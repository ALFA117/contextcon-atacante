import { HOME_COUNTRY } from "../agents/constants";
import type { AttackKind, AuthEvent, Dataset, EventType } from "./types";

// Eventos propios para correr las mismas reglas: `pnpm run:compare --events archivo.json`.
// Acepta un arreglo de eventos (AuthEvent, ver types.ts) o el archivo que escribe `pnpm data:gen` (un objeto con `events`).

const TYPES: readonly EventType[] = ["login_ok", "login_fail", "password_change", "email_change", "mfa_change", "payout"];
const KINDS: readonly AttackKind[] = ["credential_stuffing", "impossible_travel", "device_farm", "full_ato", "low_and_slow"];
/** ISO 8601 con zona horaria (Z o ±hh:mm): sin zona, cada máquina leería otra hora. */
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;
const OCTET = "(25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)";
const IPV4 = new RegExp(`^${OCTET}(\\.${OCTET}){3}$`);
/** Parece IPv4 pero no lo es: octetos mayores a 255 o con ceros a la izquierda (hay sistemas que los leen en octal, así que sería otra IP). */
const LOOKS_V4 = /^\d+(\.\d+){3}$/;
const MAX_ERRORS = 10;

/** Fecha ISO válida y que existe: Node acepta «2027-02-30» y la pasa en silencio al 2 de marzo. */
function validTs(ts: unknown): ts is string {
  if (typeof ts !== "string" || !ISO.test(ts) || !Number.isFinite(Date.parse(ts))) return false;
  const [y, m, d] = ts.slice(0, 10).split("-").map(Number);
  const day = new Date(Date.UTC(y, m - 1, d));
  return day.getUTCMonth() === m - 1 && day.getUTCDate() === d;
}

const CONTROL = /[\u0000-\u001f\u007f-\u009f]/;
/** Escribe los caracteres de control como \uXXXX (menos el salto de línea), para que un archivo ajeno no mande secuencias de escape a la terminal. */
export const printable = (s: string) => s.replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`);

/** Error de formato del archivo: el mensaje ya dice qué evento y qué campo corregir. */
export class EventsFileError extends Error {}

/** Un ataque visto desde sus etiquetas: lo que necesita measure() (src/lib/agents/metrics.ts) para medirlo. */
export interface LabeledAttack {
  id: string;
  kind: string;
  firstSeq: number;
  damageSeq: number | null; // primer retiro con esa etiqueta
}

export interface EventsFile {
  events: AuthEvent[]; // ordenados por ts, con seq = posición
  labeled: boolean; // algún evento trae attackId: se puede medir por ataque
  attacks: LabeledAttack[]; // uno por etiqueta; vacío si no hay etiquetas
  warnings: string[];
}

/**
 * Valida y ordena los eventos. Obligatorios: ts, userId, type, ip, country, city, lat, lon y deviceId; amount en los retiros.
 * Opcionales: id (si falta se numera) y attackId (la respuesta correcta, solo para medir: los agentes no la leen).
 * seq se ignora: se vuelve a numerar por hora, desde 0.
 */
export function parseEvents(raw: unknown, { homeCountry = HOME_COUNTRY } = {}): EventsFile {
  const list = Array.isArray(raw) ? raw : (raw as { events?: unknown } | null)?.events;
  if (!Array.isArray(list)) throw new EventsFileError("El archivo debe ser un arreglo de eventos, o un objeto con `events` como el que escribe `pnpm data:gen`.");
  if (list.length === 0) throw new EventsFileError("El archivo no trae eventos.");

  const errors: string[] = [];
  let trimmed = 0;
  const drafts: { event: Omit<AuthEvent, "seq" | "id">; id: string | null; ms: number }[] = [];
  list.forEach((item, i) => {
    const where = `evento ${i + 1} del archivo`;
    if (typeof item !== "object" || item === null || Array.isArray(item)) {
      errors.push(`${where}: debe ser un objeto.`);
      return;
    }
    const x = item as Record<string, unknown>;
    const bad = (field: string, what: string) => errors.push(`${where}: ${field} ${x[field] === undefined ? "falta" : `no vale (${JSON.stringify(x[field])})`}; debe ser ${what}.`);
    const text = (field: string): string => {
      const v = x[field];
      // Sin caracteres de control: el resultado se imprime en la terminal y un archivo ajeno podría colar secuencias de escape.
      if (typeof v === "string" && v.trim() !== "" && !CONTROL.test(v)) {
        const clean = v.normalize("NFC").trim();
        if (clean !== v) trimmed++;
        return clean;
      }
      bad(field, "un texto no vacío y sin caracteres de control");
      return "";
    };
    const number = (field: string, lo: number, hi: number, what: string): number => {
      const v = x[field];
      if (typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi) return v;
      bad(field, what);
      return 0;
    };

    // Una IPv4 dentro de IPv6 (::ffff:1.2.3.4) es la misma IP: sin esto, escribirla así la sacaría de su subred.
    const ip = (): string => {
      const v = text("ip").replace(/^::ffff:(?=\d+\.)/i, "");
      if (LOOKS_V4.test(v) && !IPV4.test(v)) bad("ip", "una IP válida: cada número entre 0 y 255 y sin ceros a la izquierda");
      return v;
    };

    const ts = validTs(x.ts) ? x.ts : "";
    if (!ts) bad("ts", "una fecha ISO 8601 con zona horaria, como 2027-01-04T14:10:00Z o 2027-01-04T08:10:00-06:00");
    const validType = TYPES.includes(x.type as EventType);
    if (!validType) bad("type", `uno de estos: ${TYPES.join(", ")}`);
    const type = validType ? (x.type as EventType) : "login_ok";
    const event = {
      ts,
      userId: text("userId"),
      type,
      ip: ip(),
      country: text("country").toUpperCase(),
      city: text("city"),
      lat: number("lat", -90, 90, "un número entre -90 y 90 (el viaje imposible lo necesita)"),
      lon: number("lon", -180, 180, "un número entre -180 y 180 (el viaje imposible lo necesita)"),
      deviceId: text("deviceId"),
      ...(type === "payout" ? { amount: number("amount", 0, Number.MAX_SAFE_INTEGER, "el monto del retiro, un número desde 0") } : {}),
      attackId: null as string | null,
    };
    if (typeof x.attackId === "string" && x.attackId !== "" && !CONTROL.test(x.attackId)) event.attackId = x.attackId;
    else if (x.attackId !== undefined && x.attackId !== null && x.attackId !== "") bad("attackId", "un texto sin caracteres de control o null");
    let id: string | null = null;
    if (typeof x.id === "number" || (typeof x.id === "string" && !CONTROL.test(x.id))) id = String(x.id);
    else if (x.id !== undefined) bad("id", "un texto sin caracteres de control o un número");
    drafts.push({ event, id, ms: Date.parse(event.ts) });
  });
  if (errors.length) {
    const more = errors.length > MAX_ERRORS ? [`… y ${errors.length - MAX_ERRORS} errores más.`] : [];
    throw new EventsFileError(["El archivo de eventos tiene errores:", ...errors.slice(0, MAX_ERRORS).map((e) => `  ${e}`), ...more].join("\n"));
  }

  const seen = new Map<string, Set<string>>();
  const reused = new Set<string>();
  const unique = drafts.filter((d) => {
    if (d.id === null) return true;
    // Con la hora en ms: el mismo evento escrito en otra zona horaria sigue siendo el mismo.
    const body = JSON.stringify({ ...d.event, ts: d.ms });
    const before = seen.get(d.id) ?? new Set<string>();
    seen.set(d.id, before);
    if (before.has(body)) return false;
    if (before.size) reused.add(d.id);
    before.add(body);
    return true;
  });
  const repeated = drafts.length - unique.length;

  // Por hora y, a la misma hora, en el orden del archivo (sort es estable). La hora se guarda en UTC, como la del generador.
  unique.sort((a, b) => a.ms - b.ms);
  const events: AuthEvent[] = unique.map((d, seq) => ({ seq, id: d.id ?? `e${String(seq).padStart(5, "0")}`, ...d.event, ts: new Date(d.ms).toISOString() }));

  const warnings: string[] = [];
  const notV4 = events.filter((e) => !IPV4.test(e.ip)).length;
  if (notV4) warnings.push(`${notV4} eventos con una IP que no es IPv4: la regla de subred (/24) no los agrupa.`);
  // No se juntan solos: en algunos sistemas «g01» y «G01» son dos personas, y congelar a una frenaría a la otra.
  for (const [field, what] of [["userId", "usuarios"], ["deviceId", "aparatos"]] as const) {
    const byLower = new Map<string, Set<string>>();
    for (const e of events) byLower.set(e[field].toLowerCase(), (byLower.get(e[field].toLowerCase()) ?? new Set()).add(e[field]));
    const twins = [...byLower.values()].filter((s) => s.size > 1);
    if (twins.length) warnings.push(`${twins.length} ${what} que solo difieren en mayúsculas (${[...twins[0]].join(", ")}): cuentan como distintos. Si son el mismo, escríbelos siempre igual.`);
  }
  // El mismo evento dos veces (un reintento, dos exportaciones) contaría doble y podría congelar a un cliente honesto.
  if (repeated) warnings.push(`${repeated} eventos repetidos (mismo id y mismo contenido): se cuentan una sola vez.`);
  if (reused.size) warnings.push(`${reused.size} id se repiten en eventos distintos (${[...reused][0]}): se cuentan todos.`);
  if (trimmed) warnings.push(`${trimmed} textos traían espacios al borde o letras compuestas de otra forma: se leyeron ya limpios.`);
  if (!events.some((e) => e.country === homeCountry)) warnings.push(`Ningún evento es de ${homeCountry}: todos cuentan como extranjeros. Revisa --home o el campo country.`);

  return { events, labeled: events.some((e) => e.attackId !== null), attacks: attacksOf(events), warnings };
}

/** Un ataque por etiqueta, en orden natural (A1, A2, … A10). El tipo sale del nombre si sigue el formato del generador (A5-low_and_slow). */
export function attacksOf(events: AuthEvent[]): LabeledAttack[] {
  const ids = [...new Set(events.flatMap((e) => (e.attackId ? [e.attackId] : [])))].sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  return ids.map((id) => {
    const mine = events.filter((e) => e.attackId === id);
    const suffix = id.slice(id.indexOf("-") + 1);
    return { id, kind: KINDS.includes(suffix as AttackKind) ? suffix : id, firstSeq: mine[0].seq, damageSeq: mine.find((e) => e.type === "payout")?.seq ?? null };
  });
}

/** Lo que recibe runStream: sin semilla (0) ni lista de ataques, que solo sirve para medir. */
export const toDataset = (events: AuthEvent[]): Dataset => ({ seed: 0, generatedAt: events[0]?.ts ?? "", users: new Set(events.map((e) => e.userId)).size, events, attacks: [] });
