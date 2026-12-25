import type { AuthEvent, Dataset } from "../data/types";
import { MEKO_AGENT_ID, type Meko } from "../meko";
import type { RunResult } from "./pipeline";
import { entitiesOf, type Entity } from "./types";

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
const patternText = (p: Omit<Pattern, "text">, detail: string) =>
  `Patrón de ataque confirmado: ${LABEL[p.kind]} con ${p.entity.replace(":", " ")}. ${detail} Confirmado en ${p.week}, decisión #${p.seq}. [patron ${p.kind}|${p.entity}|${p.week}|${p.seq}]`;

export function parsePatterns(raw: string): Pattern[] {
  return [...raw.matchAll(/\[patron (device_farm|slow_campaign|ip_bruteforce)\|([^|\]]+)\|([^|\]]+)\|(\d+)\]/g)].map((m) => ({
    kind: m[1] as Pattern["kind"],
    entity: m[2],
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

/** Frase corta con la misma forma que la consulta: es la que Meko recuerda con calidad alta (ver README, «Ciclo de aprendizaje»). */
const factText = (p: Pattern) => `${recallQuery(p.entity)}: es ${{ device_farm: "el aparato de una granja de dispositivos", slow_campaign: "la subred de una campaña lenta de contraseñas", ip_bruteforce: "la IP de un relleno de credenciales" }[p.kind]}.`;
const recallQuery = (entity: Entity) => `Patrón de ataque confirmado con ${entity.replace(":", " ")}`;

/**
 * Playbook en Meko, en su propio datapack.
 * - learn(): por cada patrón guarda la evidencia completa y la promueve a memoria colectiva; además deja un hecho corto para recordarlo.
 * - open(): al empezar la semana lista las memorias colectivas para saber qué entidades vigilar (no gasta búsquedas).
 * - match(): la primera vez que aparece una, la busca con context_search. Si Meko no la devuelve, no cuenta.
 */
export class MekoPlaybook implements Playbook {
  private recalled = new Map<Entity, boolean>();
  private s = { searches: 0, matches: 0 };

  private constructor(
    private readonly meko: Meko,
    private readonly datapackId: string,
    readonly conversationId: string,
    private readonly watch: Map<Entity, Pattern>,
  ) {}

  private static async conversation(meko: Meko, datapackId: string, title: string) {
    return (await meko.call<{ id: string }>("conversation_create", { datapack_id: datapackId, agent_id: MEKO_AGENT_ID, title })).id;
  }

  static async promoted(meko: Meko, datapackId: string, conversationId: string): Promise<Pattern[]> {
    const res = await meko.call<{ promoted_memories?: Array<{ data: string }> }>("memory_get_all", { datapack_id: datapackId, conversation_id: conversationId, agent_id: MEKO_AGENT_ID, promoted: true, page_size: 100 });
    return (res.promoted_memories ?? []).flatMap((m) => parsePatterns(m.data));
  }

  static async learn(meko: Meko, datapackId: string, patterns: Pattern[], title: string) {
    const conversation_id = await MekoPlaybook.conversation(meko, datapackId, title);
    const base = { datapack_id: datapackId, conversation_id, agent_id: MEKO_AGENT_ID };
    const collective = new Set((await MekoPlaybook.promoted(meko, datapackId, conversation_id)).map((p) => p.entity));
    const facts = JSON.stringify(await meko.call("memory_get_all", { ...base, page_size: 100 }));
    const add = async (p: Pattern, text: string) => {
      const res = await meko.call<{ results?: Array<{ id: string }> }>("memory_add", { ...base, text, metadata: JSON.stringify({ pattern: p.kind, entity: p.entity, week: p.week, seq: p.seq }) });
      return (res.results ?? []).map((r) => r.id);
    };
    const toPromote: string[] = [];
    let added = 0;
    for (const p of patterns) {
      if (!collective.has(p.entity)) toPromote.push(...(await add(p, p.text)));
      if (!facts.includes(factText(p))) {
        await add(p, factText(p));
        added++;
      }
    }
    if (toPromote.length) await meko.call("memory_promote", { ...base, memory_ids: toPromote });
    return { conversationId: conversation_id, promoted: toPromote.length, facts: added };
  }

  static async open(meko: Meko, datapackId: string, title: string) {
    const conv = await MekoPlaybook.conversation(meko, datapackId, title);
    const patterns = await MekoPlaybook.promoted(meko, datapackId, conv);
    return new MekoPlaybook(meko, datapackId, conv, new Map(patterns.map((p) => [p.entity, p])));
  }

  async match(e: AuthEvent) {
    const entity = entitiesOf(e).find((x) => this.watch.has(x));
    if (!entity) return null;
    if (!this.recalled.has(entity)) {
      this.s.searches++;
      const res = await this.meko.call<{ results?: { memory?: unknown; knowledge_base?: unknown } }>("context_search", {
        datapack_id: this.datapackId,
        conversation_id: this.conversationId,
        agent_id: MEKO_AGENT_ID,
        query: recallQuery(entity),
        limit: 5,
      });
      // Solo memoria y base de conocimiento: el texto de la consulta no puede confirmarse a sí mismo.
      const found = JSON.stringify([res.results?.memory, res.results?.knowledge_base]);
      this.recalled.set(entity, found.includes(entity.slice(entity.indexOf(":") + 1)));
    }
    if (!this.recalled.get(entity)) return null;
    this.s.matches++;
    return this.watch.get(entity)!;
  }

  stats() {
    return { patterns: this.watch.size, ...this.s };
  }
}
