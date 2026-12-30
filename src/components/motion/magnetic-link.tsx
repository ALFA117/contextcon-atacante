"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { motion, useMotionValue, useSpring } from "motion/react";
import { useReduced } from "./use-reduced";

const ZONE = 56;
const SPRING = { stiffness: 170, damping: 14 };

/* 03 Botón magnético, como enlace: se acerca al cursor y su texto se mueve un poco más. Solo con mouse; en táctil y con
   «reducir movimiento» se queda quieto. Se mide el envoltorio, que nunca se mueve. */
export function MagneticLink({ href, className = "", wrapClassName = "", children }: { href: string; className?: string; wrapClassName?: string; children: ReactNode }) {
  const wrap = useRef<HTMLSpanElement>(null);
  const reduced = useReduced();
  const tx = useMotionValue(0);
  const ty = useMotionValue(0);
  const lx = useMotionValue(0);
  const ly = useMotionValue(0);
  const x = useSpring(tx, SPRING);
  const y = useSpring(ty, SPRING);
  const labelX = useSpring(lx, SPRING);
  const labelY = useSpring(ly, SPRING);
  useEffect(() => {
    if (reduced || !matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const to = (nx: number, ny: number) => {
      tx.set(nx * 14);
      ty.set(ny * 9);
      lx.set(nx * 8);
      ly.set(ny * 5);
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch" || !wrap.current) return;
      const r = wrap.current.getBoundingClientRect();
      const nx = (e.clientX - r.left - r.width / 2) / (r.width / 2 + ZONE);
      const ny = (e.clientY - r.top - r.height / 2) / (r.height / 2 + ZONE);
      if (Math.abs(nx) > 1 || Math.abs(ny) > 1) to(0, 0);
      else to(nx, ny);
    };
    const rest = () => to(0, 0);
    addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", rest);
    addEventListener("blur", rest);
    // Al bajar la página el botón se aleja del cursor sin que el cursor se mueva: vuelve a su lugar.
    addEventListener("scroll", rest, { passive: true });
    return () => {
      rest();
      removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", rest);
      removeEventListener("blur", rest);
      removeEventListener("scroll", rest);
    };
  }, [reduced, tx, ty, lx, ly]);
  return (
    <span ref={wrap} className={`inline-flex ${wrapClassName}`}>
      <motion.a href={href} className={`grow ${className}`} style={{ x, y }} whileTap={{ scale: 0.96 }} transition={{ type: "spring", stiffness: 500, damping: 30 }}>
        <motion.span className="inline-flex items-center gap-2" style={{ x: labelX, y: labelY }}>
          {children}
        </motion.span>
      </motion.a>
    </span>
  );
}
