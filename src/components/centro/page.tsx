import Link from "next/link";
import { CENTRO } from "@/lib/centro-i18n";
import { DICT, type Lang } from "@/lib/i18n";
import { HistoryGuard } from "../history-guard";
import { Mark } from "../logo";
import { ConsoleLoader } from "./loader";
import "./centro.css";

/** El centro de control: una sola pantalla de trabajo, sin portada. */
export function CentroPage({ lang }: { lang: Lang }) {
  const t = CENTRO[lang];
  const other = lang === "es" ? "en" : "es";
  return (
    <>
      <a href="#consola" className="skip-link">{t.skip}</a>
      <HistoryGuard path={t.path} />
      <main id="consola" tabIndex={-1} className="cc outline-none" style={{ paddingTop: "env(safe-area-inset-top)" }}>
        <header className="flex min-h-12 items-center gap-3 border-b border-line-strong px-4">
          <Link href={DICT[lang].home} aria-label={`Mou Memory. ${t.home}`} className="flex min-h-11 items-center">
            <Mark className="size-7" />
          </Link>
          <h1 className="">{t.title}</h1>
          <Link href={DICT[lang].home} className="dim ml-auto flex min-h-11 items-center hover:text-ink max-sm:hidden">{t.home}</Link>
          <a href={CENTRO[other].path} hrefLang={other} lang={other} className="dim ml-auto flex min-h-11 items-center pl-4 hover:text-ink sm:ml-0">{DICT[lang].other.long}</a>
        </header>
        <noscript><p className="p-4">{t.noJs}</p></noscript>
        <ConsoleLoader lang={lang} />
      </main>
    </>
  );
}
