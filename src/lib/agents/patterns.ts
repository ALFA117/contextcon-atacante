import type { AuthEvent, Dataset } from "../data/types";
import type { RunResult } from "./pipeline";
import { entitiesOf, type Entity } from "./types";

// Los patrones confirmados y su versión en proceso, sin Meko: así el navegador puede aprenderlos y reconocerlos (src/lib/live/).
// La versión guardada en Meko está en playbook.ts.

/**
 * Patrones CONFIRMADOS: lo que sobrevive de una semana a la siguiente.
 * Viven aparte de las señales crudas (otro datapack) y solo entra lo que terminó en un bloqueo.
 */
export interface Pattern {
  kind: "device_farm" | "slow_campaign" | "ip_bruteforce";
  entity: Entity; // aparato, subred o IP que identifica a la banda
  week: string; // en qué corrida se confirmó
  seq: number; // decisión que lo confirmó
  text: string; // es lo que se guarda y se busca en Meko
}

const LABEL: Record<Pattern["kind"], string> = {
  device_farm: "granja de dispositivos",
  slow_campaign: "campaña lenta de contraseñas",
  ip_bruteforce: "relleno de credenciales",
};

/**
 * Saca los patrones confirmados de una corrida. Usa las decisiones del Investigador, nunca la respuesta correcta.
 * Solo necesita las decisiones: sirve igual con una corrida en memoria que con la grabada en results/seed42-meko.json.
 */
export function confirmPatterns(ds: Dataset, run: Pick<RunResult, "decisions">, week: string): Pattern[] {
  const found = new Map<Entity, Pattern>();
  for (const d of run.decisions) {
    if (d.action !== "BLOCK") continue;
    const [, ip, subnet, device] = entitiesOf(ds.events[d.seq]);
    const byKind = { device_farm: device, slow_campaign: subnet, ip_bruteforce: ip };
    for (const r of d.reasons) {
      if (!(r.kind in byKind)) continue;
      if (r.kind === "device_farm" && r.points < 3) continue; // una posible tableta familiar no se aprende como granja
      const kind = r.kind as Pattern["kind"];
      const entity = byKind[kind];
      if (found.has(entity)) continue;
      found.set(entity, { kind, entity, week, seq: d.seq, text: patternText({ kind, entity, week, seq: d.seq }, r.detail) });
    }
  }
  return [...found.values()];
}

// La marca [patron ...] permite leer el patrón aunque Meko devuelva solo el texto de la memoria promovida.
// La entidad trae un dato del atacante (el nombre de su aparato): sin escapar, podría cerrar la marca o escribir una falsa.
const escapeEntity = (e: Entity) => e.replace(/[%|[\]]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
const unescapeEntity = (e: string) => e.replace(/%(25|7C|5B|5D)/g, (_, h: string) => String.fromCharCode(parseInt(h, 16)));
const patternText = (p: Omit<Pattern, "text">, detail: string) =>
  `Patrón de ataque confirmado: ${LABEL[p.kind]} con ${p.entity.replace(":", " ")}. ${detail} Confirmado en ${p.week}, decisión #${p.seq}. [patron ${p.kind}|${escapeEntity(p.entity)}|${p.week}|${p.seq}]`;

/** Lee la marca de una memoria. Vale solo la última: la escribe este código al final, después del detalle, que cita datos ajenos. */
export function parsePatterns(raw: string): Pattern[] {
  return [...raw.matchAll(/\[patron (device_farm|slow_campaign|ip_bruteforce)\|([^|\]]+)\|([^|\]]+)\|(\d+)\]/g)].slice(-1).map((m) => ({
    kind: m[1] as Pattern["kind"],
    entity: unescapeEntity(m[2]),
    week: m[3],
    seq: Number(m[4]),
    text: raw,
  }));
}

/** Lo que el Investigador recuerda de semanas anteriores. */
export interface Playbook {
  /** Patrón confirmado que toca este evento, o null. */
  match(e: AuthEvent): Promise<Pattern | null>;
  stats(): { patterns: number; searches: number; matches: number };
}

export class LocalPlaybook implements Playbook {
  private matches = 0;
  constructor(private readonly patterns: Pattern[]) {}
  async match(e: AuthEvent) {
    const ents = entitiesOf(e);
    const p = this.patterns.find((x) => ents.includes(x.entity)) ?? null;
    if (p) this.matches++;
    return p;
  }
  stats() {
    return { patterns: this.patterns.length, searches: 0, matches: this.matches };
  }
}
