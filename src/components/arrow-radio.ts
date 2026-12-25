import type { KeyboardEvent } from "react";

/** Flechas en un grupo de opciones: pasan a la opción vecina y la activan, como un grupo de radio nativo. */
export function arrowRadio(e: KeyboardEvent<HTMLElement>) {
  const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
  if (!step) return;
  e.preventDefault();
  const items = [...e.currentTarget.querySelectorAll<HTMLElement>("[role=radio]")];
  const next = items[(items.indexOf(document.activeElement as HTMLElement) + step + items.length) % items.length];
  next.focus();
  next.click();
}
