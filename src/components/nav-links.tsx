"use client";

import { useEffect, useState } from "react";
import { motion, useScroll } from "motion/react";

/** Enlaces de la barra. Una raya marca la sección que se está leyendo y se desliza de un enlace a otro. */
export function NavLinks({ links, item }: { links: { id: string; href: string; label: string; cls: string }[]; item: string }) {
  const { scrollY } = useScroll();
  const [here, setHere] = useState<string | null>(null);
  useEffect(() => {
    const read = () => {
      const line = innerHeight * 0.4;
      const now = [...document.querySelectorAll<HTMLElement>("main > section[id]")].find((s) => {
        const r = s.getBoundingClientRect();
        return r.top <= line && r.bottom > line;
      });
      setHere(now?.id ?? null);
    };
    return scrollY.on("change", read);
  }, [scrollY]);
  return (
    <ul className="mr-2 hidden items-center border-r border-line pr-2 md:flex xl:mr-4 xl:pr-4">
      {links.map((l) => (
        <li key={l.id} className={`relative ${l.cls}`}>
          <a href={l.href} aria-current={here === l.id ? "location" : undefined} className={`${item} aria-[current]:text-ink`}>
            {l.label}
          </a>
          {here === l.id && <motion.span layoutId="aqui" data-aqui aria-hidden className="pointer-events-none absolute inset-x-2 bottom-1 h-[3px] rounded-full bg-brand xl:inset-x-3" transition={{ type: "spring", stiffness: 420, damping: 36 }} />}
        </li>
      ))}
    </ul>
  );
}
