import { LocalSharedMemory } from "../agents/local-memory";
import type { Entity } from "../agents/types";

/**
 * La memoria del centro de control: la misma memoria compartida en proceso, con una diferencia. Cuando un analista libera
 * a un cliente, las señales de ese caso se apartan: siguen escritas, pero ya no se le devuelven al Investigador.
 */
export class LiveMemory extends LocalSharedMemory {
  /** señal apartada -> caso (seq) que la apartó */
  readonly setAside = new Map<string, number>();

  async recall(entities: Entity[], atSeq: number) {
    return (await super.recall(entities, atSeq)).filter((s) => !this.setAside.has(s.id));
  }
}
