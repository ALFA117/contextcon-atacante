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
          <Link href={DICT[lang].home} aria-label={`Mou Memory. ${t.home}`} className="flex min-h-11 shrink-0 items-center whitespace-nowrap">
            <Mark className="size-7" />
            <span className="ml-2 text-[14px] font-semibold max-[359px]:hidden">Mou Memory</span>
          </Link>
          <h1 className="shrink-0 whitespace-nowrap border-l border-line-strong pl-3">{t.title}</h1>
          <p className="cc-lead dim min-w-0 truncate max-xl:hidden">{t.lead}</p>
          <Link href={DICT[lang].home} className="dim ml-auto flex min-h-11 shrink-0 items-center hover:text-ink max-md:hidden">{t.home}</Link>
          <a href={CENTRO[other].path} hrefLang={other} lang={other} className="dim ml-auto flex min-h-11 items-center pl-1 hover:text-ink sm:pl-3 md:ml-0">{DICT[lang].other.long}</a>
        </header>
        <p className="cc-lead mini border-b border-line-strong px-4 py-2 xl:hidden">
          {t.lead} {t.honest} <a className="whitespace-nowrap font-semibold underline underline-offset-2" href={`${DICT[lang].home}#meko`}>{t.official}</a>
        </p>
        <noscript><p className="p-4">{t.noJs}</p></noscript>
        <ConsoleLoader lang={lang} />
      </main>
    </>
  );
}
