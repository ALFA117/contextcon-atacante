import type { TryResult } from "./try-attack";
import type { Move } from "./try-plans";

export type Headline = "empty" | "noLogin" | "noPayout" | "both" | "memory" | "other" | "late" | "won";

/** El resultado en una frase, según lo que pasó en los dos sistemas. */
export function headlineOf(moves: Move[], { alone, shared }: TryResult): Headline {
  if (moves.length === 0) return "empty";
  // Si ya lo frenaron se dice, aunque todavía no haya intentado retirar.
  if (shared.attempted === 0 && !shared.block) return moves.some((m) => m.kind === "login") ? "noPayout" : "noLogin";
  if (shared.stolen === 0) return alone.stolen > 0 || !alone.block ? "memory" : "both";
  if (!shared.block) return "won";
  // Un bloqueo anterior al primer robo no llegó tarde: frenó una cuenta y el ladrón robó en otra.
  const theft = moves.findIndex((m, i) => m.kind === "payout" && (shared.steps[i] === "allow" || shared.steps[i] === "alert"));
  return shared.block.move < theft ? "other" : "late";
}
