import Link from "next/link";
import { HOME } from "@/lib/home-i18n";
import { HOW } from "@/lib/how-i18n";
import { CENTRO_PATH, DICT, type Lang } from "@/lib/i18n";
import { TRY } from "@/lib/try-i18n";
import { HistoryGuard } from "./history-guard";
import { LangLink } from "./lang-link";
import { Logo } from "./logo";
import { MobileMenu } from "./mobile-menu";
import { NavLinks } from "./nav-links";

export function SiteNav({ lang = "es", page = "home", otherHref }: { lang?: Lang; page?: "home" | "how"; otherHref?: string }) {
  const d = DICT[lang];
  const t = d.nav;
  const how = HOW[lang];
  // En la portada los enlaces son anclas; desde otra página llevan de vuelta a la sección de la portada.
  const at = (id: string) => (page === "home" ? `#${id}` : `${d.home}#${id}`);
  const home = HOME[lang];
  const links = [
    { id: "meko", label: home.nav.meko, cls: "" },
    { id: "repeticion", label: t.replay, cls: "hidden lg:block" },
    { id: "decisiones", label: t.decisions, cls: "" },
    { id: "intenta", label: TRY[lang].nav, cls: "hidden lg:block" },
  ];
  // «Por qué es difícil» va solo en el menú del celular: es la primera sección bajo la portada y en la barra no caben las dos.
  // «Decisiones» va solo ahí también: su lugar en la barra lo ocupa el centro de control.
  const menu = [{ href: CENTRO_PATH[lang], label: DICT[lang].hero.cta }, { href: at("dificil"), label: home.nav.hard }, ...links.map((l) => ({ href: at(l.id), label: l.label })), { href: how.path, label: how.nav }, { href: at("revisa"), label: home.nav.check }, { href: "https://github.com/ALFA117/contextcon-atacante", label: t.code }];
  // Entre 768 y 1279 px van más juntos, para que quepan todos en una línea sin apretar el logo.
  const item = "flex min-h-11 min-w-11 items-center whitespace-nowrap justify-center rounded-control px-3 md:max-xl:px-2 text-[16px] font-medium text-ink-2 transition-colors hover:text-ink";
  return (
    <header className="sticky top-0 z-40 bg-base/90 backdrop-blur-md" style={{ paddingTop: "env(safe-area-inset-top)" }}>
      {/* La barra está en las dos páginas: aquí se arregla «Atrás» después de un ancla nativa (ver history-guard.tsx). */}
      <HistoryGuard path={page === "home" ? d.home : how.path} />
      <nav aria-label={t.main} className="wrap flex h-[72px] items-center">
        <a href={page === "home" ? "#inicio" : d.home} className="flex min-h-11 items-center" aria-label="Mou Memory">
          <Logo />
        </a>
        <span className="small ml-4 mr-auto hidden border-l border-line pl-4 xl:block">{home.tag}</span>
        <span className="mr-auto xl:hidden" />
        <Link href={CENTRO_PATH[lang]} className={`${item} hidden md:flex`}>
          {DICT[lang].hero.cta}
        </Link>
        <NavLinks links={links.filter((l) => l.id !== "decisiones").map((l) => ({ ...l, href: at(l.id) }))} item={item} />
        <MobileMenu label={home.menu} links={menu} className="md:hidden" />
        <Link href={how.path} aria-current={page === "how" ? "page" : undefined} className={`${item} mr-1 hidden md:flex aria-[current=page]:text-ink aria-[current=page]:underline aria-[current=page]:underline-offset-8`}>
          {how.nav}
        </Link>
        <LangLink href={otherHref ?? d.other.href} hrefLang={lang === "es" ? "en" : "es"} lang={lang === "es" ? "en" : "es"} className={item}>
          {/* Sin aria-label: el nombre accesible incluye lo que se ve («EN» o «English»), así funciona también al navegar por voz. */}
          <span className="sm:hidden">
            {d.other.label}
            <span className="sr-only"> ({d.other.long})</span>
          </span>
          <span className="hidden sm:inline">{d.other.long}</span>
        </LangLink>
        <a href="https://github.com/ALFA117/contextcon-atacante" className={`${item} -mr-2 hidden md:flex xl:-mr-3`} aria-label={t.codeLabel}>
          {t.code}
        </a>
      </nav>
    </header>
  );
}
