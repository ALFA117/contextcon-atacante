"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { animate, motion, useMotionValue, useTransform } from "motion/react";
import { useReduced } from "./use-reduced";

const LEAD = { type: "spring", stiffness: 260, damping: 28 } as const;
const TRAIL = { type: "spring", stiffness: 65, damping: 12.5 } as const;
const W = 46; // ancho interior de la pista (52) menos el margen
const D = 22; // diámetro de la bolita

/** 01 Interruptor elástico: los dos bordes de la bolita son dos resortes. El de adelante llega primero, así la bolita se
    estira hacia donde va y aterriza redonda; el color de la pista sigue su posición. Toda la fila es el botón. */
export function Switch({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  const reduced = useReduced();
  const rest = checked ? W - D : 0;
  const left = useMotionValue(rest);
  const right = useMotionValue(rest + D);
  const mounted = useRef(false);
  const clipPath = useTransform(() => {
    let l = Math.min(Math.max(left.get(), 0), W);
    let r = Math.min(Math.max(right.get(), 0), W);
    if (r - l < D * 0.9) {
      const mid = Math.min(Math.max((l + r) / 2, D * 0.45), W - D * 0.45);
      [l, r] = [mid - D * 0.45, mid + D * 0.45];
    }
    return `inset(0 ${(W - r).toFixed(2)}px 0 ${l.toFixed(2)}px round ${D / 2}px)`;
  });
  const fill = useTransform(() => Math.min(1, Math.max(0, ((left.get() + right.get()) / 2 - D / 2) / (W - D))));
  const aim = (l: number, r: number, toRight: boolean) => {
    if (reduced) {
      left.jump(l);
      right.jump(r);
      return;
    }
    animate(left, l, { ...(toRight ? TRAIL : LEAD), velocity: left.getVelocity() });
    animate(right, r, { ...(toRight ? LEAD : TRAIL), velocity: right.getVelocity() });
  };
  useEffect(() => {
    if (mounted.current) aim(rest, rest + D, checked);
    mounted.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checked]);
  // Al presionar se estira un poco hacia donde va a ir; si se suelta fuera, regresa.
  const press = () => !reduced && aim(checked ? rest - D * 0.22 : rest, checked ? rest + D : rest + D * 1.22, !checked);
  const release = () => aim(rest, rest + D, checked);
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onPointerDown={(e) => e.button === 0 && press()}
      onPointerLeave={release}
      onPointerCancel={release}
      onClick={() => onChange(!checked)}
      className="inline-flex min-h-11 cursor-pointer touch-manipulation items-center gap-3 rounded-control text-left font-medium text-ink"
    >
      <span aria-hidden className="relative h-7 w-[52px] shrink-0 overflow-hidden rounded-full bg-line-strong">
        <motion.span className="absolute inset-0 bg-brand" style={{ opacity: fill }} />
        <motion.span data-knob className="absolute inset-[3px] bg-paper" style={{ clipPath }} />
      </span>
      {children}
    </button>
  );
}
