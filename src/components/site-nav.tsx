import { Code2, Languages } from "lucide-react";
import { DICT, type Lang } from "@/lib/i18n";

/* Marca propia: un escudo con tres nodos de memoria; el rosa es el atacante. */
export function Mark({ className = "size-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <path d="M16 2.5 28 7v8.6c0 7-5 11.9-12 14-7-2.1-12-7-12-14V7z" fill="var(--ok)" stroke="var(--ink)" strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M10.5 13.5 21.5 12 16 22z" fill="none" stroke="var(--ink)" strokeWidth="2" strokeLinejoin="round" />
      <circle cx="10.5" cy="13.5" r="2.6" fill="var(--paper)" stroke="var(--ink)" strokeWidth="1.8" />
      <circle cx="21.5" cy="12" r="2.6" fill="var(--paper)" stroke="var(--ink)" strokeWidth="1.8" />
      <circle cx="16" cy="22" r="2.6" fill="var(--bad)" stroke="var(--ink)" strokeWidth="1.8" />
    </svg>
  );
}

export function SiteNav({ lang = "es" }: { lang?: Lang }) {
  const d = DICT[lang];
  const t = d.nav;
  const links = [
    { id: "repeticion", label: t.replay },
    { id: "ataques", label: t.attacks },
    { id: "decisiones", label: t.decisions },
  ];
  return (
    <header className="sticky top-0 z-40 border-b-[3px] border-ink bg-paper" style={{ paddingTop: "env(safe-area-inset-top)" }}>
      <nav aria-label={t.main} className="mx-auto flex h-[68px] max-w-[1320px] items-center gap-2 px-4 sm:px-6">
        <a href="#inicio" className="mr-auto flex min-h-11 items-center gap-2.5">
          <Mark />
          <span className="t-title whitespace-nowrap text-lg uppercase min-[380px]:text-xl">Mou Memory</span>
        </a>
        <ul className="hidden items-center gap-2 md:flex">
          {links.map((l) => (
            <li key={l.id}>
              <a href={`#${l.id}`} className="flex min-h-11 items-center px-3 font-bold underline-offset-[6px] hover:underline hover:decoration-[3px]">
                {l.label}
              </a>
            </li>
          ))}
        </ul>
        <a
          href={d.other.href}
          hrefLang={lang === "es" ? "en" : "es"}
          lang={lang === "es" ? "en" : "es"}
          aria-label={d.other.name}
          className="brut-sm press flex min-h-11 min-w-11 items-center justify-center gap-1.5 bg-paper px-3 font-bold"
        >
          <Languages className="hidden size-5 shrink-0 min-[380px]:block" strokeWidth={2.5} aria-hidden />
          <span className="t-num">{d.other.label}</span>
        </a>
        <a
          href="https://github.com/ALFA117/contextcon-atacante"
          className="brut-sm press flex min-h-11 min-w-11 items-center justify-center gap-2 bg-info px-3 font-bold sm:px-4"
          aria-label={t.codeLabel}
        >
          <Code2 className="size-5" strokeWidth={2.5} aria-hidden />
          <span className="hidden sm:inline">{t.code}</span>
        </a>
      </nav>
    </header>
  );
}
