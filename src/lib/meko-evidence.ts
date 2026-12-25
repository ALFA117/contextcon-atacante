// Partes sin red de scripts/meko-evidence.ts: comparar el catálogo, recorrer páginas y encontrar puntajes en lo que devuelve Meko.

/** Los cuatro pendientes que reconoce selflearning_shortfalls (se piden todos, aunque el estado ya no los muestre). */
export const TODO_IDS = ["add_context", "clarify_prompts", "refresh_sources", "check_source_errors"] as const;

/** Herramientas que deciden tareas del plan: Postgres (AMP), compartir y proyectos. */
export const WATCHED_PREFIXES = ["amp_", "datapack_share", "project_"];

export interface ToolsDiff {
  count: number;
  added: string[];
  removed: string[];
  /** Las del plan que hay hoy (AMP, compartir y proyectos). */
  watched: string[];
  /** Las del plan que no estaban en la copia guardada. */
  watchedNew: string[];
  amp: boolean;
}

/** Qué cambió entre la copia guardada del catálogo y el de hoy. */
export function diffTools(before: string[], now: string[]): ToolsDiff {
  const old = new Set(before);
  const fresh = new Set(now);
  const added = now.filter((n) => !old.has(n)).sort();
  const watched = now.filter((n) => WATCHED_PREFIXES.some((p) => n.startsWith(p))).sort();
  return {
    count: now.length,
    added,
    removed: before.filter((n) => !fresh.has(n)).sort(),
    watched,
    watchedNew: watched.filter((n) => added.includes(n)),
    amp: now.some((n) => n.startsWith("amp_")),
  };
}

/** Solo se reemplaza la copia del catálogo si llegó completo: nada vacío y ninguna herramienta perdida. */
export const safeToReplaceTools = (diff: ToolsDiff) => diff.count > 0 && diff.removed.length === 0;

/** Un puntaje como lo puede mandar Meko (0.86, 86, "0.86" o "86%"), llevado a la escala de 0 a 1. */
export function toUnit(v: unknown): number | null {
  const n = typeof v === "string" ? Number.parseFloat(v) : v;
  if (typeof n !== "number" || !Number.isFinite(n)) return null;
  return n > 1 && n <= 100 ? n / 100 : n;
}

/** Coincide si redondeado o truncado a 2 decimales da la cifra publicada (0.864 y 0.869 son 0.86; 0.95 no es 0.94). */
export const sameFigure = (n: number, target: number) => [Math.round(n * 100), Math.floor(n * 100 + 1e-9)].includes(Math.round(target * 100));

export interface ScoreHit {
  /** Ruta dentro del JSON, por ejemplo `patterns.shortfalls.add_context.data.responses[0].searches[2].latest_run.score`. */
  path: string;
  value: number;
  /** El valor tal como llegó. */
  raw: unknown;
  /** El objeto más cercano con log_id o test_prompt_id (o el que contiene el puntaje), para citarlo. */
  context: Record<string, unknown>;
}

const SCORE_KEY = /score|similarity|relevance|^(after|before|top|max|value)$/i;

/**
 * Busca puntajes que den alguno de `targets` (por ejemplo 0.86 y 0.94).
 * Con `anyKey` mira cualquier clave numérica: sirve para avisar de coincidencias que no están en una clave de puntaje.
 */
export function findScores(data: unknown, targets: number[], opts: { path?: string; anyKey?: boolean } = {}): ScoreHit[] {
  const hits: ScoreHit[] = [];
  const hasId = (o: Record<string, unknown>) => typeof o.log_id === "string" || typeof o.test_prompt_id === "string";
  const visit = (node: unknown, at: string, owner: Record<string, unknown> | null) => {
    if (Array.isArray(node)) {
      node.forEach((v, i) => visit(v, `${at}[${i}]`, owner));
      return;
    }
    if (!node || typeof node !== "object") return;
    const o = node as Record<string, unknown>;
    // El puntaje puede estar anidado (latest_run.score): se cita el objeto más cercano que tenga log_id o test_prompt_id.
    const nearest = hasId(o) ? o : owner;
    for (const [k, v] of Object.entries(o)) {
      const here = at ? `${at}.${k}` : k;
      const n = typeof v === "number" || typeof v === "string" ? toUnit(v) : null;
      if (n !== null && (opts.anyKey || SCORE_KEY.test(k)) && targets.some((t) => sameFigure(n, t))) {
        hits.push({ path: here, value: n, raw: v, context: nearest ?? o });
      } else visit(v, here, nearest);
    }
  };
  visit(data, opts.path ?? "", null);
  return hits;
}

export interface SavedPrompt {
  test_prompt_id: string;
  log_id: string | null;
}

/** Búsquedas guardadas como prueba (test_prompt_id) que ya se repitieron al menos una vez, sin duplicados. */
export function replayedPrompts(data: unknown): SavedPrompt[] {
  const found = new Map<string, SavedPrompt>();
  const visit = (node: unknown) => {
    if (Array.isArray(node)) return node.forEach(visit);
    if (!node || typeof node !== "object") return;
    const o = node as Record<string, unknown>;
    if (typeof o.test_prompt_id === "string" && o.test_prompt_id && o.latest_run && !found.has(o.test_prompt_id)) {
      found.set(o.test_prompt_id, { test_prompt_id: o.test_prompt_id, log_id: typeof o.log_id === "string" ? o.log_id : null });
    }
    Object.values(o).forEach(visit);
  };
  visit(data);
  return [...found.values()];
}

export interface Paged {
  responses: Record<string, unknown>[];
  /** Se llegó al tope de páginas con más por leer. */
  truncated: boolean;
  /** La respuesta no dijo si había más (sin has_more): puede faltar el resto. */
  noHasMore?: boolean;
  /** Falló una página; las anteriores se conservan. */
  error?: string;
}

/** Pide páginas de 10 filas hasta que has_more sea falso, sin perder las que ya llegaron si una falla. */
export async function readPages(call: (page: number) => Promise<Record<string, unknown>>, maxPages: number): Promise<Paged> {
  const responses: Record<string, unknown>[] = [];
  for (let page = 1; page <= maxPages; page++) {
    let r: Record<string, unknown>;
    try {
      r = await call(page);
    } catch (e) {
      if (!responses.length) throw e;
      return { responses, truncated: true, error: e instanceof Error ? e.message : String(e) };
    }
    responses.push(r);
    if (typeof r?.has_more !== "boolean") return { responses, truncated: false, noHasMore: true };
    if (!r.has_more) return { responses, truncated: false };
  }
  return { responses, truncated: true };
}

/** Claves de identidad o de acceso que no se guardan en results/ (el registro junta cualquier búsqueda hecha sobre el datapack). */
const PRIVATE_KEY = /e_?mail|^(user|owner|author|actor|member)s?(_?(id|name))?$|^(display|full|first|last)_?name$|[a-z]_by$|[a-z]By$|^(token|secret|password|cookie|authorization)$|api_?key|(access|refresh|id|bearer)_?token$/i;
const EMAIL = /[\p{L}\p{M}\p{N}_.+-]+@[\p{L}\p{M}\p{N}_-]+(\.[\p{L}\p{M}\p{N}_-]+)+/gu;
const CREDENTIAL = /\bBearer\s+[^\s"']+|\b(mko_tkn|gsk|sk)[_-][\w-]+/gi;

/**
 * Quita identidad y llaves de lo que se va a guardar: por nombre de clave y también dentro de cualquier texto
 * (correos, «Bearer …» y los valores de `secrets`, por ejemplo la llave que trae un mensaje de error).
 * Con `keys: false` solo limpia textos: es para el catálogo de herramientas, donde `email` o `user_id` son parámetros y no datos.
 */
export const redactor = (secrets: (string | undefined)[] = [], { keys = true } = {}) => {
  const known = secrets.map((s) => s?.trim() ?? "").filter((s) => s.length >= 8);
  return (key: string, value: unknown) => {
    if (keys && PRIVATE_KEY.test(key) && value !== null) return "[omitido]";
    if (typeof value !== "string") return value;
    return known.reduce((text, s) => text.replaceAll(s, "[omitido]"), value).replace(CREDENTIAL, "[omitido]").replace(EMAIL, "[omitido]");
  };
};

/** Nombre del archivo de evidencia. Una lectura fallida va aparte, y si ya hay uno de ese día se numera: nunca se pisa la evidencia buena. */
export function evidenceFile(capturedAt: string, ok: boolean, exists: (file: string) => boolean): string {
  const base = `results/meko-evidence-${capturedAt.slice(0, 10)}${ok ? "" : "-fallida"}`;
  let file = `${base}.json`;
  for (let n = 2; exists(file); n++) file = `${base}-${n}.json`;
  return file;
}
