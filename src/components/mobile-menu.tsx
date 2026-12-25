"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Menu, X } from "lucide-react";

/* Menú del celular: abre una lista con las mismas anclas de la barra; se cierra al elegir, con Escape o al tocar fuera. */
export function MobileMenu({ label, links, className = "" }: { label: string; links: { href: string; label: string }[]; className?: string }) {
  const [open, setOpen] = useState(false);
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
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-2 rounded-control px-3 text-[16px] font-medium text-ink-2 hover:text-ink"
      >
        {open ? <X className="size-5" strokeWidth={2} aria-hidden /> : <Menu className="size-5" strokeWidth={2} aria-hidden />}
        <span className="max-[359px]:sr-only">{label}</span>
      </button>
      <ul id={id} hidden={!open} className="absolute inset-x-0 top-full border-b border-line bg-paper px-5 py-2 shadow-[0_12px_24px_rgb(20_32_27/.08)]">
        {links.map((l) => (
          <li key={l.href}>
            <a href={l.href} onClick={() => setOpen(false)} className="flex min-h-12 items-center text-[17px] font-medium text-ink">
              {l.label}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
