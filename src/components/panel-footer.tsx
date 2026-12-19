import Link from "next/link";
import { HOW } from "@/lib/how-i18n";
import { type Dict } from "@/lib/i18n";
import { Logo } from "./logo";
import { type PanelData } from "./panel-data";
import { Skeleton } from "./ui";

export function Footer({ t: tr, data }: { t: Dict; data: PanelData }) {
  const t = data.explainTotals;
  return (
    <footer className="border-t border-line bg-surface py-12">
      <div className="wrap grid gap-8 lg:grid-cols-[240px_1fr]">
        <div className="flex flex-col items-start gap-2">
          <Logo />
          <Link className="link" href={HOW[tr.home === "/" ? "es" : "en"].path}>
            {HOW[tr.home === "/" ? "es" : "en"].nav}
          </Link>
          <a className="link" href="https://github.com/ALFA117/contextcon-atacante">
            {tr.nav.codeLabel}
          </a>
        </div>
        <div className="small flex max-w-[76ch] flex-col gap-3">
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
    </footer>
  );
}

export function PanelSkeleton({ t }: { t: Dict }) {
  return (
    <section id="repeticion" aria-busy="true" aria-label={t.player.loading} className="section wrap flex flex-col gap-6">
      <Skeleton className="h-12 w-full max-w-md" />
      <Skeleton className="h-14 w-full" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-[460px]" />
        <Skeleton className="h-[460px]" />
      </div>
      <span className="sr-only">{t.player.loading}…</span>
    </section>
  );
}
