"use client";

import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion, stagger } from "motion/react";
import { Menu, X } from "lucide-react";
import { useReduced } from "./motion/use-reduced";

/* 07 Menú que nace del botón: crece desde el botón que lo abre y regresa a él al cerrar.
   Menú del celular: abre una lista con las mismas anclas de la barra; se cierra al elegir, con Escape o al tocar fuera. */
export function MobileMenu({ label, links, className = "" }: { label: string; links: { href: string; label: string }[]; className?: string }) {
  const [open, setOpen] = useState(false);
  const [origin, setOrigin] = useState("80% 0px");
  const reduced = useReduced();
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    // Escape cierra y devuelve el foco al botón, para que no se pierda en un enlace que se oculta.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    const onDown = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown);
    };
  }, [open]);
  return (
    <div
      ref={root}
      className={className}
      // Con Tab fuera del menú también se cierra.
      onBlur={(e) => !root.current?.contains(e.relatedTarget as Node | null) && setOpen(false)}
    >
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={(e) => {
          // El centro del botón, medido desde la esquina de la lista, que ocupa todo el ancho justo debajo de la barra.
          const r = e.currentTarget.getBoundingClientRect();
          const bar = e.currentTarget.closest("header")?.getBoundingClientRect();
          setOrigin(`${r.left + r.width / 2}px ${r.top + r.height / 2 - (bar?.bottom ?? r.bottom)}px`);
          setOpen((o) => !o);
        }}
        className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-2 rounded-control px-3 text-[16px] font-medium text-ink-2 hover:text-ink press"
      >
        {open ? <X className="size-5" strokeWidth={2} aria-hidden /> : <Menu className="size-5" strokeWidth={2} aria-hidden />}
        <span className="max-[359px]:sr-only">{label}</span>
      </button>
      <AnimatePresence>
        {open && (
          <motion.ul
            id={id}
            style={{ transformOrigin: origin }}
            variants={{
              closed: { opacity: 0, scale: reduced ? 1 : 0.5 },
              open: { opacity: 1, scale: 1, transition: { scale: { type: "spring", stiffness: 520, damping: 32 }, opacity: { duration: 0.09 }, delayChildren: stagger(0.025, { startDelay: 0.02 }) } },
              gone: { opacity: 0, scale: reduced ? 1 : 0.5, transition: { duration: 0.14, ease: [0.11, 0, 0.5, 0] } },
            }}
            initial="closed"
            animate="open"
            exit="gone"
            className="absolute inset-x-0 top-full max-h-[calc(100dvh-72px)] overflow-y-auto overscroll-contain border-b border-line bg-paper px-5 py-2 shadow-[0_12px_24px_rgb(20_32_27/.08)]"
          >
            {links.map((l) => (
              <motion.li key={l.href} variants={reduced ? undefined : { closed: { y: -4, opacity: 0 }, open: { y: 0, opacity: 1, transition: { duration: 0.18 } } }}>
                <a href={l.href} onClick={() => setOpen(false)} className="flex min-h-12 items-center text-[17px] font-medium text-ink">
                  {l.label}
                </a>
              </motion.li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
