"use client";

import { useEffect, useState, type ReactNode } from "react";
import { animate, motion, useMotionValue, useTransform } from "motion/react";
import { useReduced } from "./use-reduced";

const SLANT = Math.tan((14 * Math.PI) / 180);

/* 05 Esqueleto que se revela: cuando llega la corrida, el brillo de carga hace una última pasada y se lleva el esqueleto,
   que está encima del contenido real. El contenido ya está debajo, con su alto definitivo: nada salta. */
export function SkeletonSweep({ children }: { children: ReactNode }) {
  const reduced = useReduced();
  const [gone, setGone] = useState(false);
  const k = useMotionValue(0);
  // El alto de la franja es el de la ventana: la inclinación de 14° se mantiene aunque la sección sea larga.
  const clipPath = useTransform(k, (v) => `polygon(calc(${v * 140 - 20}% + ${50 * SLANT}vh) 0, 100% 0, 100% 100%, calc(${v * 140 - 20}% - ${50 * SLANT}vh) 100%)`);
  const x = useTransform(k, (v) => `${v * 700 - 150}%`);
  const opacity = useTransform(k, (v) => 1 - v);
  useEffect(() => {
    const a = animate(k, 1, reduced ? { duration: 0.18, ease: "linear" } : { duration: 0.62, ease: [0.35, 0.1, 0.65, 0.9] });
    a.then(() => setGone(true));
    return () => a.stop();
  }, [k, reduced]);
  if (gone) return null;
  return (
    <div aria-hidden data-sweep className="pointer-events-none absolute inset-x-0 top-0 z-10 h-dvh max-h-full overflow-hidden">
      <motion.div className="absolute inset-0 bg-surface" style={reduced ? { opacity } : { clipPath }}>
        {children}
      </motion.div>
      {!reduced && <motion.span className="shine absolute -top-[10%] left-0 h-[120%] w-1/5" style={{ x, skewX: -14 }} />}
    </div>
  );
}
