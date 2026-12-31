"use client";

import { createContext, useContext } from "react";
import type { CentroDict } from "@/lib/centro-i18n";
import type { Lang } from "@/lib/i18n";
import type { LiveStore, Snapshot } from "@/lib/live/store";

export type View = "events" | "web" | "cases" | "ask" | "attack" | "file";
export interface Centro {
  lang: Lang;
  t: CentroDict;
  store: LiveStore;
  snap: Snapshot;
  /** El dato elegido: se marca igual en eventos, hilos y casos. */
  pick: string | null;
  /** Elige un dato y abre lo que se sabe de él. `stay` deja el foco donde está (quien buscó quizá vuelva a escribir). */
  look: (entity: string | null, stay?: boolean) => void;
  view: View;
  setView: (v: View) => void;
  openCase: number | null;
  setOpenCase: (seq: number | null) => void;
  /** El caso que se está leyendo; null si al lado se ve otra cosa. Es lo que resaltan la tabla, los hilos y el reloj. */
  reading: number | null;
  /** A dónde va el foco después de dibujar, cuando el botón que se pulsó desaparece. */
  focusNext: (id: string) => void;
}
const Ctx = createContext<Centro | null>(null);
export const CentroProvider = Ctx.Provider;
export function useCentro() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useCentro va dentro de la consola.");
  return c;
}
