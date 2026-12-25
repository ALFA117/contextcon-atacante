"use client";

import { motionValue } from "motion/react";

/* Lo que la portada le cuenta al fondo: qué tan prendida está la memoria (0 a 1), qué cuentas se vaciaron sin ella y dónde
   está el texto, para que la malla se atenúe debajo de él. */
export const memoryLight = motionValue(0);
export const scene: { robbed: readonly number[]; text: HTMLElement | null } = { robbed: [], text: null };
