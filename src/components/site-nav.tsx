"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Code2, Moon, Sun } from "lucide-react";
import { press } from "./ui";

const LINKS = [
  { id: "repeticion", label: "Repetición" },
  { id: "ataques", label: "Ataques" },
  { id: "decisiones", label: "Decisiones" },
];

/* Marca propia: un escudo hecho de tres nodos de memoria unidos. */
export function Mark({ className = "size-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <path d="M16 2.5 28 7v8.6c0 7-5 11.9-12 14-7-2.1-12-7-12-14V7z" fill="color-mix(in srgb, var(--accent) 16%, transparent)" stroke="var(--accent)" strokeWidth="1.8" />
      <path d="M10.5 13.5 21.5 12 16 22z" fill="none" stroke="var(--accent)" strokeWidth="1.4" />
      <circle cx="10.5" cy="13.5" r="2.2" fill="var(--accent)" />
      <circle cx="21.5" cy="12" r="2.2" fill="var(--accent)" />
      <circle cx="16" cy="22" r="2.2" fill="var(--danger)" />
    </svg>
  );
}

function ThemeToggle() {
  // El tema vive en <html data-theme>; lo leemos como fuente externa.
  const theme = useSyncExternalStore(
    (cb) => {
      const mo = new MutationObserver(cb);
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
      return () => mo.disconnect();
    },
    () => (document.documentElement.dataset.theme === "light" ? "light" : "dark"),
    () => null,
  );
  const flip = () => {
    const next = theme === "light" ? "dark" : "light";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("mou-theme", next);
    } catch {}
  };
  return (
    <motion.button
      onClick={flip}
      whileTap={{ scale: 0.92 }}
      whileHover={{ scale: 1.05 }}
      transition={press}
      aria-label={theme === "light" ? "Cambiar a modo oscuro" : "Cambiar a modo claro"}
      className="grid size-11 cursor-pointer place-items-center rounded-full border border-line text-ink-2 hover:text-ink"
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={theme ?? "dark"}
          initial={{ opacity: 0, rotate: -90, scale: 0.6 }}
          animate={{ opacity: 1, rotate: 0, scale: 1 }}
          exit={{ opacity: 0, rotate: 90, scale: 0.6 }}
          transition={{ type: "spring", stiffness: 300, damping: 20 }}
        >
          {theme === "light" ? <Moon className="size-[18px]" aria-hidden /> : <Sun className="size-[18px]" aria-hidden />}
        </motion.span>
      </AnimatePresence>
    </motion.button>
  );
}

export function SiteNav() {
  const [active, setActive] = useState<string | null>(null);
  useEffect(() => {
    // Las secciones del panel aparecen después de cargar los datos: se buscan en cada scroll.
    let raf = 0;
    const update = () => {
      raf = 0;
      const line = window.innerHeight * 0.4;
      let current: string | null = null;
      for (const l of LINKS) {
        const el = document.getElementById(l.id);
        if (el && el.getBoundingClientRect().top <= line) current = l.id;
      }
      setActive(current);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-[color-mix(in_srgb,var(--bg)_72%,transparent)] backdrop-blur-xl" style={{ paddingTop: "env(safe-area-inset-top)" }}>
      <nav aria-label="Principal" className="mx-auto flex h-16 max-w-7xl items-center gap-2 px-4 sm:px-6">
        <a href="#inicio" className="mr-auto flex min-h-11 items-center gap-2.5 rounded-lg pr-2">
          <Mark />
          <span className="t-title text-lg">Mou Memory</span>
        </a>
        <ul className="hidden items-center gap-1 md:flex">
          {LINKS.map((l) => (
            <li key={l.id}>
              <a href={`#${l.id}`} className={`relative flex min-h-11 items-center rounded-full px-4 text-sm transition-colors ${active === l.id ? "text-ink" : "text-ink-3 hover:text-ink"}`}>
                {active === l.id && (
                  <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-full border border-line-strong bg-surface-2" transition={{ type: "spring", stiffness: 380, damping: 30 }} />
                )}
                <span className="relative">{l.label}</span>
              </a>
            </li>
          ))}
        </ul>
        <motion.a
          href="https://github.com/ALFA117/contextcon-atacante"
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
          transition={press}
          className="flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full border border-line px-3 text-sm text-ink-2 hover:text-ink sm:px-4"
          aria-label="Código en GitHub"
        >
          <Code2 className="size-[18px]" aria-hidden />
          <span className="hidden sm:inline">Código</span>
        </motion.a>
        <ThemeToggle />
      </nav>
    </header>
  );
}
