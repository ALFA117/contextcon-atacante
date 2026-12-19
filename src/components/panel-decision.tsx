import { ChevronRight, TriangleAlert } from "lucide-react";
import { type Dict } from "@/lib/i18n";
import { type Ev, type PanelDecision } from "./panel-data";
import { SW } from "./panel-state";
import { Status } from "./ui";

/** `translatable`: solo la corrida 42 tiene traducciones de las explicaciones (están en i18n por número de evento). */
export function DecisionCard({ t, d, e, translatable = true }: { t: Dict; d: PanelDecision; e: Ev; translatable?: boolean }) {
  const tr = translatable ? t.explanation[d.seq] : undefined;
  const text = (tr ?? d.explanation)?.replace(/\*+/g, ""); // el modelo escribe negritas en Markdown
  const block = d.action === "BLOCK";
  return (
    <article>
      <h3 className="text-[1.5rem] font-bold leading-tight tracking-[-0.02em]">{t.decisions.head(block, d.seq)}</h3>
      <p className="mt-1 text-ink-2">{t.decisions.meta(t.names.event[e[3]], e[2], e[4])}</p>
      {!e[9] && (
        <p className="mt-3">
          <Status tone="warn" icon={<TriangleAlert className="size-[18px] shrink-0" strokeWidth={SW} aria-hidden />}>
            {t.decisions.falseAlert}
          </Status>
        </p>
      )}
      {text && <p className="mt-5 max-w-[68ch] leading-[1.65]">{text}</p>}
      {!text && <p className="small mt-5 max-w-[68ch]">{t.decisions.noExplanation}</p>}
      {text && tr && t.decisions.translated && <p className="small mt-2">{t.decisions.translated}</p>}
      <h4 className="mt-7 font-semibold">{t.decisions.evidence(d.score)}</h4>
      <ul className="mt-3 flex flex-col gap-3">
        {d.reasons.map((r, i) => (
          <li key={i} className="flex flex-wrap gap-x-3 gap-y-1.5">
            <span className="w-7 shrink-0 font-semibold">+{r.points}</span>
            <span className="flex-1">
              <span className="font-medium">{t.names.signal[r.kind] ?? r.kind}</span>
              <span className="small block">{t.decisions.from(t.names.agent[r.agent] ?? r.agent, r.fromSeq)}</span>
            </span>
            {r.fromSeq < d.seq && <span className="h-fit max-sm:ml-10 shrink-0 rounded-[6px] bg-brand-soft px-2 py-1 text-[14px] font-semibold leading-tight text-on-soft">{t.decisions.remembered}</span>}
          </li>
        ))}
      </ul>
      {d.trace && <TraceDetails t={t} d={d} trace={d.trace} />}
    </article>
  );
}

/* Lo que el Investigador hizo, en orden, con los identificadores para buscarlo en Meko. */
function TraceDetails({ t, d, trace }: { t: Dict; d: PanelDecision; trace: NonNullable<PanelDecision["trace"]> }) {
  const n = (x: number) => x.toLocaleString("en-US");
  const [es, en] = trace.guide.split(/ \(|\)$/); // la guía titula cada patrón «español (english)»
  const guide = t.locale.startsWith("en") ? (en ?? es) : es;
  return (
    <details className="group mt-5">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 font-semibold text-brand [&::-webkit-details-marker]:hidden">
        <ChevronRight className="size-5 shrink-0 transition-transform group-open:rotate-90 motion-reduce:transition-none" strokeWidth={SW} aria-hidden />
        {t.trace.open}
      </summary>
      <ol className="mt-1 flex list-decimal flex-col gap-1.5 pl-7 text-[16px] marker:text-ink-2">
        <li>{t.trace.recalled(d.memoryHits)}</li>
        <li>{t.trace.scored(d.score, d.action === "BLOCK" ? t.side.block : t.side.alert)}</li>
        <li>
          {t.trace.guide} <span className="font-semibold">{guide}</span>
        </li>
        <li>{t.trace.wrote(n(trace.inputTokens), n(trace.outputTokens))}</li>
      </ol>
      <dl className="small mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
        <dt>{t.trace.id}</dt>
        <dd className="break-all font-mono text-[14px] text-ink">{trace.messageId}</dd>
        {trace.reportHash && (
          <>
            <dt>{t.trace.report}</dt>
            <dd className="break-all font-mono text-[14px] text-ink">{trace.reportHash}</dd>
          </>
        )}
      </dl>
    </details>
  );
}
