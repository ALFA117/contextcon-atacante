import { ChevronRight, ShieldBan, TriangleAlert } from "lucide-react";
import { type Dict } from "@/lib/i18n";
import { type Ev, type PanelDecision } from "./panel-data";
import { SW } from "./panel-state";
import { Badge } from "./ui";

export function DecisionCard({ t, d, e }: { t: Dict; d: PanelDecision; e: Ev }) {
  const text = (t.explanation[d.seq] ?? d.explanation)?.replace(/\*+/g, ""); // el modelo escribe negritas en Markdown
  const block = d.action === "BLOCK";
  return (
    <article className="rounded-md bg-paper p-5 text-ink sm:p-6">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={block ? "ok" : "warn"} icon={block ? <ShieldBan className="size-3.5" strokeWidth={SW} aria-hidden /> : <TriangleAlert className="size-3.5" strokeWidth={SW} aria-hidden />}>
          {block ? t.side.block : t.side.alert}
        </Badge>
        <span className="t-num text-[14px] font-bold">
          #{d.seq} · {t.names.event[e[3]]} · {e[2]} · {e[4]}
        </span>
        <span className="t-num ml-auto text-[14px]">{d.score} pts</span>
      </div>
      {text && <p className="mt-3 leading-relaxed">{text}</p>}
      {text && t.explanation[d.seq] && t.decisions.translated && <p className="mt-1 text-[13px] text-ink-2">{t.decisions.translated}</p>}
      <ul className="mt-3 flex flex-col gap-1.5 border-t-2 border-dashed border-ink pt-3">
        {d.reasons.map((r, i) => {
          const remembered = r.fromSeq < d.seq;
          return (
            <li key={i} className="flex gap-2 text-[14px] leading-snug">
              <span className="t-num w-7 shrink-0 font-bold">+{r.points}</span>
              <span>
                <b>{t.names.signal[r.kind] ?? r.kind}</b> · {t.names.agent[r.agent] ?? r.agent} · #{r.fromSeq}
                {remembered && (
                  <span className="ml-1.5 inline-block rounded-[4px] border-[1.5px] border-ink bg-ok px-1.5 text-[12px] font-bold">{t.decisions.remembered}</span>
                )}
              </span>
            </li>
          );
        })}
      </ul>
      {d.trace && <TraceDetails t={t} d={d} trace={d.trace} />}
      {!e[9] && (
        <p className="mt-3 flex items-center gap-1.5 text-[14px] font-bold">
          <TriangleAlert className="size-4" strokeWidth={SW} aria-hidden /> {t.decisions.falseAlert}
        </p>
      )}
    </article>
  );
}

/* Lo que el Investigador hizo, en orden, con los identificadores para buscarlo en Meko. */
function TraceDetails({ t, d, trace }: { t: Dict; d: PanelDecision; trace: NonNullable<PanelDecision["trace"]> }) {
  const n = (x: number) => x.toLocaleString("en-US");
  const [es, en] = trace.guide.split(/ \(|\)$/); // la guía titula cada patrón «español (english)»
  const guide = t.locale.startsWith("en") ? (en ?? es) : es;
  return (
    <details className="group mt-3 border-t-2 border-dashed border-ink pt-1 text-[14px]">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 font-bold [&::-webkit-details-marker]:hidden">
        <ChevronRight className="size-5 shrink-0 transition-transform group-open:rotate-90 motion-reduce:transition-none" strokeWidth={SW} aria-hidden />
        {t.trace.open}
      </summary>
      <ol className="flex list-decimal flex-col gap-1 pl-6 marker:font-bold">
        <li>{t.trace.recalled(d.memoryHits)}</li>
        <li>{t.trace.scored(d.score, d.action === "BLOCK" ? t.side.block : t.side.alert)}</li>
        <li>
          {t.trace.guide} <b>{guide}</b>
        </li>
        <li>{t.trace.wrote(n(trace.inputTokens), n(trace.outputTokens))}</li>
      </ol>
      <dl className="t-num mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[12px]">
        <dt className="font-bold">{t.trace.id}</dt>
        <dd className="break-all">{trace.messageId}</dd>
        {trace.reportHash && (
          <>
            <dt className="font-bold">{t.trace.report}</dt>
            <dd className="break-all">{trace.reportHash}</dd>
          </>
        )}
      </dl>
    </details>
  );
}
