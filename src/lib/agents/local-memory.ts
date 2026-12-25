import type { Entity, Signal } from "./types";

// Las memorias que viven en el proceso, sin Meko, MCP ni zod: así el navegador puede correr las reglas (try-attack.ts) sin descargarlos.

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
