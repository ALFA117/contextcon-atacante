import { type Dict } from "@/lib/i18n";
import { type PanelData } from "./panel-data";
import { Skeleton } from "./ui";

export function Footer({ t: tr, data }: { t: Dict; data: PanelData }) {
  const t = data.explainTotals;
  return (
    <footer className="block flex flex-col gap-2 bg-paper-2 p-5 text-[14px] md:col-span-2 lg:col-span-6">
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
    </footer>
  );
}

export function PanelSkeleton({ t }: { t: Dict }) {
  return (
    <>
      <div id="repeticion" className="block flex flex-col gap-4 p-6 md:col-span-2 lg:col-span-6" aria-busy="true" aria-label={t.player.loading}>
        <Skeleton className="h-6 w-28" />
        <Skeleton className="h-10 w-full max-w-md" />
        <Skeleton className="h-16 w-full" />
        <span className="sr-only">{t.player.loading}…</span>
      </div>
      {[0, 1].map((k) => (
        <div key={k} className="block flex flex-col gap-3 p-5 lg:col-span-3">
          <Skeleton className="h-8 w-48" />
          <div className="grid grid-cols-3 gap-2">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-16" />
            ))}
          </div>
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-7" />
          ))}
        </div>
      ))}
    </>
  );
}
