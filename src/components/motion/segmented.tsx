"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { animate, motion, useMotionValue, useTransform } from "motion/react";
import { arrowRadio } from "../arrow-radio";
import { useReduced } from "./use-reduced";

const LEAD = { type: "spring", stiffness: 900, damping: 66 } as const;
const TRAIL = { type: "spring", stiffness: 260, damping: 32 } as const;

/** 04 Pestaña que se desliza, en un grupo de opciones: el borde de adelante sale primero y el de atrás lo alcanza 80 ms
    después, así la pastilla se estira y se encoge. Neutro a propósito, para no competir con el botón primario. */
export function Segmented<T extends string | number | boolean>({ label, value, options, onChange, className = "", describedBy }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; className?: string; describedBy?: string }) {
  const root = useRef<HTMLDivElement>(null);
  const placed = useRef(false);
  // Antes de medir (servidor y primer cuadro) la opción activa trae su propio fondo; después lo pone la pastilla.
  const [ready, setReady] = useState(false);
  const reduced = useReduced();
  const left = useMotionValue(0);
  const right = useMotionValue(0);
  const width = useMotionValue(0);
  const clipPath = useTransform(() => `inset(0 ${(width.get() - right.get()).toFixed(2)}px 0 ${left.get().toFixed(2)}px round 6px)`);
  const target = useCallback(() => {
    const el = root.current?.querySelector<HTMLElement>("[aria-checked=true]");
    return el && { l: el.offsetLeft - 4, r: el.offsetLeft - 4 + el.offsetWidth };
  }, []);
  const snap = useCallback(() => {
    const g = target();
    if (!g || !root.current) return;
    width.set(root.current.clientWidth - 8);
    left.jump(g.l);
    right.jump(g.r);
  }, [target, left, right, width]);

  useLayoutEffect(() => {
    if (!placed.current || reduced) {
      placed.current = true;
      snap();
      return;
    }
    const g = target();
    if (!g) return;
    const toRight = g.l + g.r > left.get() + right.get();
    const [front, back] = toRight ? [right, left] : [left, right];
    const a = animate(front, toRight ? g.r : g.l, LEAD);
    const b = animate(back, toRight ? g.l : g.r, { ...TRAIL, delay: Math.abs(back.getVelocity()) > 5 ? 0 : 0.08 });
    return () => {
      a.stop();
      b.stop();
    };
  }, [value, reduced, snap, target, left, right]);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let last = 0;
    // También cubre el cambio de letra al cargar la tipografía. Solo si el ancho cambió: si no, cortaría la animación.
    const ro = new ResizeObserver(() => {
      if (el.offsetWidth === last) return;
      last = el.offsetWidth;
      snap();
      setReady(true);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [snap]);

  return (
    <div ref={root} role="radiogroup" aria-label={label} aria-describedby={describedBy} onKeyDown={arrowRadio} className={`relative inline-flex rounded-control bg-surface p-1 ${className}`}>
      <span aria-hidden className={`pointer-events-none absolute inset-1 drop-shadow-[0_1px_1.5px_rgb(20_32_27/.18)] ${ready ? "" : "hidden"}`}>
        <motion.span data-pill className="absolute inset-0 bg-paper" style={{ clipPath }} />
      </span>
      {options.map((o) => {
        const on = value === o.value;
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(o.value)}
            className={`press relative min-h-11 min-w-11 grow cursor-pointer whitespace-nowrap rounded-[6px] px-3 text-[16px] sm:px-4 ${on ? `font-semibold text-ink ${ready ? "" : "bg-paper"}` : "font-medium text-ink-2 hover:text-ink"}`}
          >
            {/* El texto en negritas reserva su ancho: al elegir otra opción nada se recorre. */}
            <span className="inline-grid">
              <span className="[grid-area:1/1]">{o.label}</span>
              <span aria-hidden className="invisible [grid-area:1/1] h-0 overflow-hidden font-semibold">{o.label}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
