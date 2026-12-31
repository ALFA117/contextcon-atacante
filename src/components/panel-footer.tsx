import Link from "next/link";
import { HOME } from "@/lib/home-i18n";
import { HOW } from "@/lib/how-i18n";
import { CENTRO_PATH, type Dict } from "@/lib/i18n";
import { Logo } from "./logo";
import { type PanelData } from "./panel-data";
import { Skeleton } from "./ui";

export function Footer({ t: tr, data }: { t: Dict; data: PanelData }) {
  const t = data.explainTotals;
  const lang = tr.home === "/" ? "es" : "en";
  const h = HOME[lang];
  const repo = "https://github.com/ALFA117/contextcon-atacante";
  return (
    <footer className="pt-6 pb-14">
      <div className="wrap">
        <div className="grid gap-10 border-t border-line-strong/50 pt-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="flex flex-col items-start gap-2">
          <Logo large />
          <p className="small mt-6 font-semibold text-ink">{h.footer.materials}</p>
          <Link className="link" href={CENTRO_PATH[lang]}>
            {tr.hero.cta}
          </Link>
          <Link className="link" href={HOW[lang].path}>
            {HOW[lang].nav}
          </Link>
          <a className="link" href={lang === "es" ? `${repo}/blob/main/README.es.md` : `${repo}#readme`}>
            README
          </a>
          <a className="link" href={`${repo}/blob/main/docs/decision-walkthroughs.md`}>
            {h.check.walk}
          </a>
          <a className="link" href={repo}>
            {tr.nav.codeLabel}
          </a>
        </div>
        <div className="small flex max-w-[76ch] flex-col gap-3">
          <p className="font-semibold text-ink">{h.footer.by}</p>
          <p>
            {tr.footer.synthetic} {tr.footer.syntheticText}
            {data.source.meko ? tr.footer.inMeko : ""}.
          </p>
          {t && <p>{tr.footer.explained(data.explainModel ?? "", t.calls, (t.inputTokens + t.outputTokens).toLocaleString("en-US"), t.kbSearches, t.traces, t.artifacts)}</p>}
          {data.source.conversationId && (
            <p>
              {tr.footer.conversation}: <code className="break-all font-mono text-[14px]">{data.source.conversationId}</code>
            </p>
          )}
        </div>
        </div>
      </div>
    </footer>
  );
}

export function PanelSkeleton({ t }: { t: Dict }) {
  return (
    <section id="repeticion" aria-busy="true" aria-label={t.player.loading} className="section">
      <noscript>
        <p className="wrap mb-8">
          {t.player.noJs}{" "}
          <a className="link" href={`https://github.com/ALFA117/contextcon-atacante${t.home === "/" ? "/blob/main/README.es.md" : "#readme"}`}>
            README
          </a>
        </p>
      </noscript>
      <SkeletonShape t={t} />
      <span className="sr-only">{t.player.loading}…</span>
    </section>
  );
}

/** La forma de la repetición: el título y su texto ya se conocen, así que son los de verdad; lo demás son los tres paneles. */
export function SkeletonShape({ t }: { t: Dict }) {
  return (
    <div className="wrap" aria-hidden>
      <p className="h2">{t.player.title}</p>
      <p className="lead mt-4">{t.player.sub}</p>
      <Skeleton className="mt-10 h-[450px] sm:h-[320px]" />
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Skeleton className="h-[460px]" />
        <Skeleton className="h-[460px]" />
      </div>
    </div>
  );
}
