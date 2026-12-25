// Where the agents keep their signals. Three versions of one interface: MekoMemory (the real shared memory, over Meko's
// memory_add and memory_search), LocalSharedMemory (the same idea in process, for tests and runs without keys) and
// IsolatedMemory (no sharing: the baseline we compare against).
import { z } from "zod";
import type { Entity, Signal, SignalKind } from "./types";
import { MEKO_AGENT_ID, type Meko } from "../meko";

export interface MemoryStats {
  writes: number;
  reads: number;
  hits: number;
}

/**
 * Dónde guardan sus señales los agentes.
 * - shared: todos los agentes escriben y el Investigador lee el historial completo (Meko o la versión local).
 * - isolated: no hay memoria compartida; el Investigador solo ve las señales del evento actual.
 */
export interface SignalMemory {
  readonly mode: "shared" | "isolated";
  readonly label: string;
  write(signal: Signal): Promise<void>;
  /** Señales previas (seq <= atSeq) que tocan alguna de las entidades. */
  recall(entities: Entity[], atSeq: number): Promise<Signal[]>;
  /** ¿Vale la pena consultar? Evita gastar búsquedas cuando ninguna entidad tiene señales. */
  mightKnow(entities: Entity[]): boolean;
  stats(): MemoryStats;
  close(): Promise<void>;
}

/**
 * Qué entidades vale la pena recordar para decidir si consultar la memoria.
 * Un intento fallido ajeno no vuelve sospechosa a la cuenta (sí a la IP y la subred que lo hicieron).
 */
export function indexable(signal: Signal): Entity[] {
  return signal.kind === "foreign_fail" ? signal.entities.filter((e) => !e.startsWith("user:")) : signal.entities;
}

/** Sin memoria compartida: cada agente vive en su silo. */
export class IsolatedMemory implements SignalMemory {
  readonly mode = "isolated" as const;
  readonly label = "Sin memoria compartida";
  async write() {}
  async recall() {
    return [];
  }
  mightKnow() {
    return false;
  }
  stats() {
    return { writes: 0, reads: 0, hits: 0 };
  }
  async close() {}
}

/** Memoria compartida en proceso. SOLO para desarrollo y pruebas: el benchmark final usa MekoMemory. */
export class LocalSharedMemory implements SignalMemory {
  readonly mode = "shared" as const;
  readonly label = "Memoria compartida (local, desarrollo)";
  private byEntity = new Map<Entity, Signal[]>();
  private s: MemoryStats = { writes: 0, reads: 0, hits: 0 };

  async write(signal: Signal) {
    this.s.writes++;
    indexable(signal).forEach((e) => this.index.add(e));
    for (const e of signal.entities) {
      const list = this.byEntity.get(e) ?? [];
      list.push(signal);
      this.byEntity.set(e, list);
    }
  }
  async recall(entities: Entity[], atSeq: number) {
    this.s.reads++;
    const seen = new Map<string, Signal>();
    for (const e of entities) for (const sig of this.byEntity.get(e) ?? []) if (sig.seq <= atSeq) seen.set(sig.id, sig);
    this.s.hits += seen.size;
    return [...seen.values()];
  }
  private index = new Set<Entity>();
  mightKnow(entities: Entity[]) {
    return entities.some((e) => this.index.has(e));
  }
  stats() {
    return { ...this.s };
  }
  async close() {}
}

const KINDS = ["ip_bruteforce", "ip_known_bad", "foreign_fail", "foreign_login", "impossible_travel", "new_device", "device_shared", "account_change", "change_burst", "payout_after_change"] as const satisfies readonly SignalKind[];
/** Lo que se lee de Meko decide bloqueos: una señal con otra forma detiene la corrida en vez de sumar puntos inventados. */
const SIGNAL = z.object({
  id: z.string(),
  kind: z.enum(KINDS),
  severity: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  agent: z.enum(["vigilante-login", "vigilante-dispositivos", "vigilante-comportamiento", "investigador"]),
  seq: z.number().int(),
  ts: z.string().refine((v) => Number.isFinite(Date.parse(v))),
  userId: z.string(),
  entities: z.array(z.string()),
  text: z.string(),
  ip: z.string().optional(),
  homeIp: z.boolean().optional(),
});

function readSignal(raw: string, hitId: string): Signal {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    throw new Error(`Meko memory_search: la señal ${hitId} no es JSON.`);
  }
  const r = SIGNAL.safeParse(json);
  if (!r.success) throw new Error(`Meko memory_search: la señal ${hitId} no tiene la forma esperada (${r.error.issues.map((i) => i.path.join(".")).join(", ")}).`);
  return r.data;
}

const SEARCH_LIMIT = 40;
/** Desde cuántas señales útiles se sospecha que la búsqueda se llenó. La mayor de las corridas publicadas trajo 20. */
const SATURATED_AT = 22;
/** Tope al repetir por entidad. El esquema de Meko no declara un máximo: si no aceptara este, se usa el de siempre. */
const RETRY_LIMIT = 200;

interface MekoHit {
  id: string;
  memory: string;
  metadata?: Record<string, unknown>;
}

/**
 * Memoria compartida real en Meko.
 * Cada señal se escribe en la conversación de la corrida (conversation_id) y se busca filtrando por run_id = conversación,
 * con agent_id común, para que todos los agentes la lean. En memory_add, run_id es solo un dato de la traza: no delimita la escritura.
 * El índice local solo guarda QUÉ entidades tienen señales (para no gastar búsquedas en vano); el contenido se lee de Meko.
 */
export class MekoMemory implements SignalMemory {
  readonly mode = "shared" as const;
  readonly label = "Memoria compartida (Meko)";
  private known = new Set<Entity>();
  private s: MemoryStats = { writes: 0, reads: 0, hits: 0 };

  constructor(
    readonly meko: Meko,
    private readonly conversationId: string,
  ) {}

  static async open(meko: Meko, title: string) {
    const conv = await meko.call<{ id: string }>("conversation_create", { agent_id: MEKO_AGENT_ID, title });
    return new MekoMemory(meko, conv.id);
  }

  get runId() {
    return this.conversationId;
  }

  async write(signal: Signal) {
    this.s.writes++;
    indexable(signal).forEach((e) => this.known.add(e));
    const res = await this.meko.call<{ results?: unknown }>("memory_add", {
      conversation_id: this.conversationId,
      run_id: this.conversationId,
      agent_id: MEKO_AGENT_ID,
      text: signal.text,
      metadata: JSON.stringify({ signal: JSON.stringify(signal) }),
    });
    // Una respuesta con otra forma (una página de error, por ejemplo) no guardó nada: sin esto se perdería en silencio.
    if (!Array.isArray(res?.results)) throw new Error("Meko memory_add: la respuesta no trae `results`; la señal no se guardó.");
  }

  async recall(entities: Entity[], atSeq: number) {
    const out = await this.search(entities, atSeq);
    // La búsqueda trae 40 resultados como máximo. Si volvió casi llena, alguien pudo inundar la memoria con intentos fallidos
    // baratos para que no quepan las señales que importan: se repite por entidad, cada una con su propio tope y más alto.
    if (out.size >= SATURATED_AT) {
      for (const e of entities) {
        const more = await this.search([e], atSeq, RETRY_LIMIT).catch(() => this.search([e], atSeq));
        for (const [id, s] of more) out.set(id, s);
      }
    }
    this.s.hits += out.size;
    return [...out.values()];
  }

  private async search(entities: Entity[], atSeq: number, limit = SEARCH_LIMIT): Promise<Map<string, Signal>> {
    this.s.reads++;
    const query = `Señales de fraude sobre ${entities.map((e) => e.replace(":", " ")).join(", ")}`;
    const res = await this.meko.call<{ results?: MekoHit[] }>("memory_search", {
      conversation_id: this.conversationId,
      run_id: this.conversationId,
      agent_id: MEKO_AGENT_ID,
      query,
      limit,
    });
    // Una lista vacía es legítima; una respuesta sin lista, no: contarla como «sin recuerdos» daría los números de los agentes solos.
    if (!Array.isArray(res?.results)) throw new Error("Meko memory_search: la respuesta no trae `results`.");
    const want = new Set(entities);
    const out = new Map<string, Signal>();
    for (const hit of res.results) {
      const raw = hit.metadata?.signal;
      if (typeof raw !== "string") continue;
      const sig = readSignal(raw, hit.id);
      if (sig.seq <= atSeq && sig.entities.some((e) => want.has(e))) out.set(sig.id, sig);
    }
    return out;
  }

  mightKnow(entities: Entity[]) {
    return entities.some((e) => this.known.has(e));
  }
  stats() {
    return { ...this.s };
  }
  async close() {
    await this.meko.close();
  }
}
