"use client";

import { useSyncExternalStore } from "react";

/* «Reducir movimiento» en vivo: el useReducedMotion de Motion solo lee la preferencia al montar; este reacciona si la
   persona la cambia con la página abierta. */
const QUERY = "(prefers-reduced-motion: reduce)";
const subscribe = (cb: () => void) => {
  const mq = window.matchMedia(QUERY);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};
export const useReduced = () => useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches, () => false);
