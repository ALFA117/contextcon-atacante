"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

const TARGETS = "h2, .panel, ol > li, dl > div";

/* Entradas al bajar. El contenido nunca espera escondido: es visible desde el servidor y solo se anima en el momento en
   que asoma. Lo que ya estaba en pantalla al cargar no se toca, y sin JavaScript o con «reducir movimiento» no pasa nada. */
export function Entrances() {
  const path = usePathname();
  useEffect(() => {
    // Al cambiar de página, Next conserva la anterior escondida: se toma la que se ve.
    const main = [...document.querySelectorAll("main")].find((m) => m.getClientRects().length);
    if (!main || !("IntersectionObserver" in window)) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const known = new WeakSet<Element>();
    const io = new IntersectionObserver((entries) => {
      let n = 0;
      for (const e of entries) {
        const first = !known.has(e.target);
        known.add(e.target);
        if (!e.isIntersecting) continue;
        io.unobserve(e.target);
        if (first || reduce.matches) continue;
        // Un panel con algo fijo adentro (el resumen de «Intenta robar») solo se aclara: si se mueve, lo fijo se sale de la pantalla.
        const moves = !e.target.querySelector("[class*=sticky]");
        e.target.animate(moves ? [{ opacity: 0, transform: "translateY(18px)" }, { opacity: 1, transform: "none" }] : [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 40 * n++, easing: "cubic-bezier(.16,1,.3,1)", fill: "backwards" });
      }
    });
    const watch = (root: ParentNode) => {
      for (const el of root.querySelectorAll(TARGETS)) if (!el.closest("#inicio") && !el.parentElement?.closest(TARGETS)) io.observe(el);
    };
    watch(main);
    // La repetición y las decisiones se pintan cuando llega la corrida.
    const mo = new MutationObserver((ms) => {
      for (const m of ms) for (const node of m.addedNodes) if (node instanceof HTMLElement && node.matches("section[id]")) watch(node);
    });
    mo.observe(main, { childList: true });
    return () => {
      io.disconnect();
      mo.disconnect();
    };
  }, [path]);
  return null;
}
