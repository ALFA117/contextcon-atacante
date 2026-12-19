import { DICT, type Lang } from "@/lib/i18n";
import { Logo } from "./logo";

export function SiteNav({ lang = "es" }: { lang?: Lang }) {
  const d = DICT[lang];
  const t = d.nav;
  const links = [
    { id: "repeticion", label: t.replay },
    { id: "ataques", label: t.attacks },
    { id: "decisiones", label: t.decisions },
  ];
  const item = "flex min-h-11 min-w-11 items-center justify-center rounded-control px-3 text-[16px] font-medium text-ink-2 transition-colors hover:text-ink";
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper" style={{ paddingTop: "env(safe-area-inset-top)" }}>
      <nav aria-label={t.main} className="wrap flex h-16 items-center">
        <a href="#inicio" className="mr-auto flex min-h-11 items-center" aria-label="Mou Memory">
          <Logo />
        </a>
        <ul className="mr-4 hidden items-center border-r border-line pr-4 md:flex">
          {links.map((l) => (
            <li key={l.id}>
              <a href={`#${l.id}`} className={item}>
                {l.label}
              </a>
            </li>
          ))}
        </ul>
        <a href={d.other.href} hrefLang={lang === "es" ? "en" : "es"} lang={lang === "es" ? "en" : "es"} className={item}>
          {/* Sin aria-label: el nombre accesible incluye lo que se ve («EN» o «English»), así funciona también al navegar por voz. */}
          <span className="sm:hidden">
            {d.other.label}
            <span className="sr-only"> ({d.other.long})</span>
          </span>
          <span className="hidden sm:inline">{d.other.long}</span>
        </a>
        <a href="https://github.com/ALFA117/contextcon-atacante" className={`${item} -mr-3 hidden min-[400px]:flex`} aria-label={t.codeLabel}>
          {t.code}
        </a>
      </nav>
    </header>
  );
}
