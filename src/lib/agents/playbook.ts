import type { AuthEvent } from "../data/types";
import { MEKO_AGENT_ID, type Meko } from "../meko";
import { parsePatterns, type Pattern, type Playbook } from "./patterns";
import { entitiesOf, type Entity } from "./types";

export * from "./patterns";

/** Frase corta con la misma forma que la consulta: es la que Meko recuerda con calidad alta (ver README, «Ciclo de aprendizaje»). */
const factText = (p: Pattern) => `${recallQuery(p.entity)}: es ${{ device_farm: "el aparato de una granja de dispositivos", slow_campaign: "la subred de una campaña lenta de contraseñas", ip_bruteforce: "la IP de un relleno de credenciales" }[p.kind]}.`;
const recallQuery = (entity: Entity) => `Patrón de ataque confirmado con ${entity.replace(":", " ")}`;

const MAX_MISSES = 3;
/** El texto como queda dentro de JSON.stringify: con comillas o barras, el original no aparece tal cual. */
const inJson = (s: string) => JSON.stringify(s).slice(1, -1);

/**
 * Playbook en Meko, en su propio datapack.
 * - learn(): por cada patrón guarda la evidencia completa y la promueve a memoria colectiva; además deja un hecho corto para recordarlo.
 * - open(): al empezar la semana lista las memorias colectivas para saber qué entidades vigilar (no gasta búsquedas).
 * - match(): la primera vez que aparece una, la busca con context_search. Si Meko no la devuelve, no cuenta.
 */
export class MekoPlaybook implements Playbook {
  private recalled = new Set<Entity>();
  private missed = new Map<Entity, number>();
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
    if (!res || typeof res !== "object") throw new Error("Meko memory_get_all: la respuesta no es un objeto; no se sabe qué patrones hay.");
    return (res.promoted_memories ?? []).flatMap((m) => parsePatterns(m.data));
  }

  static async learn(meko: Meko, datapackId: string, patterns: Pattern[], title: string) {
    const conversation_id = await MekoPlaybook.conversation(meko, datapackId, title);
    const base = { datapack_id: datapackId, conversation_id, agent_id: MEKO_AGENT_ID };
    const collective = new Set((await MekoPlaybook.promoted(meko, datapackId, conversation_id)).map((p) => p.entity));
    const facts = JSON.stringify(await meko.call("memory_get_all", { ...base, page_size: 100 }));
    const add = async (p: Pattern, text: string) => {
      const res = await meko.call<{ results?: Array<{ id: string }> }>("memory_add", { ...base, text, metadata: JSON.stringify({ pattern: p.kind, entity: p.entity, week: p.week, seq: p.seq }) });
      if (!Array.isArray(res?.results)) throw new Error("Meko memory_add: la respuesta no trae `results`; el patrón no se guardó.");
      return res.results.map((r) => r.id);
    };
    const toPromote: string[] = [];
    let added = 0;
    for (const p of patterns) {
      if (!collective.has(p.entity)) toPromote.push(...(await add(p, p.text)));
      if (!facts.includes(inJson(factText(p)))) {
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
    // Un fallo no se guarda como respuesta: se vuelve a preguntar, con un tope para no gastar búsquedas sin fin.
    if (!this.recalled.has(entity) && (this.missed.get(entity) ?? 0) < MAX_MISSES) {
      this.s.searches++;
      const res = await this.meko.call<{ results?: { memory?: unknown; knowledge_base?: unknown } }>("context_search", {
        datapack_id: this.datapackId,
        conversation_id: this.conversationId,
        agent_id: MEKO_AGENT_ID,
        query: recallQuery(entity),
        limit: 5,
      });
      if (!res || typeof res !== "object") throw new Error("Meko context_search: la respuesta no es un objeto; no cuenta como «no recordó nada».");
      // Solo memoria y base de conocimiento: el texto de la consulta no puede confirmarse a sí mismo.
      const found = JSON.stringify([res.results?.memory, res.results?.knowledge_base]);
      if (found.includes(inJson(entity.slice(entity.indexOf(":") + 1)))) this.recalled.add(entity);
      else this.missed.set(entity, (this.missed.get(entity) ?? 0) + 1);
    }
    if (!this.recalled.has(entity)) return null;
    this.s.matches++;
    return this.watch.get(entity)!;
  }

  stats() {
    return { patterns: this.watch.size, ...this.s };
  }
}
