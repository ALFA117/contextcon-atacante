import type { Entity, Signal } from "./types";
import type { Meko } from "../meko";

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

interface MekoHit {
  id: string;
  memory: string;
  metadata?: Record<string, unknown>;
}

/**
 * Memoria compartida real en Meko.
 * Cada señal es una memoria del run (run_id = conversación) con agent_id común, para que todos los agentes la lean.
 * El índice local solo guarda QUÉ entidades tienen señales (para no gastar búsquedas en vano); el contenido se lee de Meko.
 */
export class MekoMemory implements SignalMemory {
  readonly mode = "shared" as const;
  readonly label = "Memoria compartida (Meko)";
  private known = new Set<Entity>();
  private s: MemoryStats = { writes: 0, reads: 0, hits: 0 };
  static readonly AGENT_ID = "contextcon:atacante";

  constructor(
    private readonly meko: Meko,
    private readonly conversationId: string,
  ) {}

  static async open(meko: Meko, title: string) {
    const conv = await meko.call<{ id: string }>("conversation_create", { agent_id: MekoMemory.AGENT_ID, title });
    return new MekoMemory(meko, conv.id);
  }

  get runId() {
    return this.conversationId;
  }

  async write(signal: Signal) {
    this.s.writes++;
    indexable(signal).forEach((e) => this.known.add(e));
    await this.meko.call("memory_add", {
      conversation_id: this.conversationId,
      run_id: this.conversationId,
      agent_id: MekoMemory.AGENT_ID,
      text: signal.text,
      metadata: JSON.stringify({ signal: JSON.stringify(signal) }),
    });
  }

  async recall(entities: Entity[], atSeq: number) {
    this.s.reads++;
    const query = `Señales de fraude sobre ${entities.map((e) => e.replace(":", " ")).join(", ")}`;
    const res = await this.meko.call<{ results?: MekoHit[] }>("memory_search", {
      conversation_id: this.conversationId,
      run_id: this.conversationId,
      agent_id: MekoMemory.AGENT_ID,
      query,
      limit: 40,
    });
    const want = new Set(entities);
    const out = new Map<string, Signal>();
    for (const hit of res.results ?? []) {
      const raw = hit.metadata?.signal;
      if (typeof raw !== "string") continue;
      const sig = JSON.parse(raw) as Signal;
      if (sig.seq <= atSeq && sig.entities.some((e) => want.has(e))) out.set(sig.id, sig);
    }
    this.s.hits += out.size;
    return [...out.values()];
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
