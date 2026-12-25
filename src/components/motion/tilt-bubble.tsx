"use client";

import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { motion, useMotionValue, useSpring, useTransform, useVelocity } from "motion/react";
import { useReduced } from "./use-reduced";

/* 09 Inclinación por velocidad: el momento de la repetición cuelga del control y se inclina en contra del arrastre, como un
   letrero. Solo al arrastrar: con teclado, al tocar la pista o mientras se reproduce sola, no gira. */
export function TiltBubble({ at, dragging, children }: { at: number; dragging: boolean; children: ReactNode }) {
  const reduced = useReduced();
  const box = useRef<HTMLSpanElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  const on = useRef(false);
  const x = useMotionValue(0);
  const shift = useMotionValue(0);
  const speed = useVelocity(x);
  const aim = useTransform(speed, (v) => (on.current ? Math.max(-22, Math.min(22, -v * 0.035)) : 0));
  const rotate = useSpring(aim, { stiffness: 380, damping: 22 });
  const origin = useTransform(shift, (s) => `calc(50% - ${s}px) 100%`);
  const tail = useTransform(shift, (s) => -s);
  useEffect(() => {
    // Un cuadro después: el salto al tocar la pista no cuenta como velocidad.
    const id = requestAnimationFrame(() => (on.current = dragging && !reduced));
    return () => cancelAnimationFrame(id);
  }, [dragging, reduced]);
  useLayoutEffect(() => {
    if (!box.current || !label.current) return;
    const w = box.current.clientWidth;
    const half = label.current.offsetWidth / 2;
    const to = at * w;
    // En las orillas la etiqueta se queda dentro de la pista y solo el piquito sigue al control.
    shift.set(Math.max(half, Math.min(w - half, to)) - to);
    if (on.current) x.set(to);
    else x.jump(to);
  }, [at, dragging, x, shift]);
  return (
    <span ref={box} aria-hidden className={`pointer-events-none absolute inset-x-0 bottom-[calc(50%+14px)] z-10 h-0 transition-opacity duration-150 ${dragging ? "opacity-100" : "opacity-0 group-focus-visible/line:opacity-100"}`}>
      <motion.span className="absolute bottom-0 left-0 w-0" style={{ x }}>
        <motion.span data-bubble className="absolute bottom-0 left-0 grid w-max justify-items-center" style={{ x: useTransform(shift, (s) => `calc(-50% + ${s}px)`), rotate: reduced ? 0 : rotate, transformOrigin: origin }}>
          <span ref={label} className="rounded-control bg-ink px-3 py-1.5 text-[15px] font-semibold whitespace-nowrap text-paper">
            {children}
          </span>
          <motion.span className="-mt-px h-[7px] w-3 bg-ink [clip-path:polygon(0_0,100%_0,50%_100%)]" style={{ x: tail }} />
        </motion.span>
      </motion.span>
    </span>
  );
}
