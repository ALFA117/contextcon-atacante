import { type Dict } from "@/lib/i18n";
import { type PanelData } from "./panel-data";
import { Skeleton } from "./ui";

export function Footer({ t: tr, data }: { t: Dict; data: PanelData }) {
  const t = data.explainTotals;
  return (
    <footer className="border-t-[3px] border-ink bg-paper-2 py-8 text-[14px]">
      <div className="wrap flex flex-col gap-2">
      <p>
        <b>{tr.footer.synthetic}</b> {tr.footer.syntheticText}
        {data.source.meko ? tr.footer.inMeko : ""}
        {data.source.conversationId ? (
          <>
            {" "}
            ({tr.footer.conversation} <code className="t-num break-all">{data.source.conversationId}</code>)
          </>
        ) : null}
        .
      </p>
      {t && (
        <p>
          {tr.footer.explained(data.explainModel ?? "", t.calls, (t.inputTokens + t.outputTokens).toLocaleString("en-US"), t.kbSearches, t.traces, t.artifacts)}
        </p>
      )}
      <p>
        <a className="inline-flex min-h-11 items-center font-bold underline decoration-2 underline-offset-4" href="https://github.com/ALFA117/contextcon-atacante">
          github.com/ALFA117/contextcon-atacante
        </a>
      </p>
      </div>
    </footer>
  );
}

export function PanelSkeleton({ t }: { t: Dict }) {
  return (
    <section id="repeticion" aria-busy="true" aria-label={t.player.loading} className="pt-12 sm:pt-16">
      <div className="wrap flex flex-col gap-6 pb-7">
        <Skeleton className="h-16 w-full max-w-xl" />
        <Skeleton className="h-16 w-full" />
        <span className="sr-only">{t.player.loading}…</span>
      </div>
      <div className="grid border-y-[3px] border-ink lg:grid-cols-2">
        <div className="h-[560px] bg-ink" />
        <div className="h-[560px] bg-ok-soft" />
      </div>
    </section>
  );
}
