import type { ReactNode } from "react";
import { ChevronRight, CircleDollarSign, TriangleAlert } from "lucide-react";
import { ALERT_AT, BLOCK_AT } from "@/lib/agents/constants";
import { type Dict } from "@/lib/i18n";
import { guideQuery, memoryQuery, recallOf, type AllowedView, type Verdict } from "./decision-data";
import { money, type Ev, type PanelData, type PanelDecision, type PanelReason } from "./panel-data";
import { SW } from "./panel-state";
import { Status } from "./ui";

/** Lo que muestra la tarjeta: una alerta o un bloqueo, una permitida o un evento sin decisión (solo desde un enlace #evento-N). */
export type Card = { kind: "flagged"; d: PanelDecision } | { kind: "allowed"; a: AllowedView; rebuilt: boolean } | { kind: "none"; seq: number; verdict: Verdict };

export const cardSeq = (c: Card) => (c.kind === "flagged" ? c.d.seq : c.kind === "allowed" ? c.a.seq : c.seq);

const subnetOf = (ip: string) => ip.split(".").slice(0, 3).join(".");
const BADGE = "h-fit shrink-0 rounded-[6px] bg-brand-soft px-2 py-1 text-[14px] font-semibold leading-tight text-on-soft";

export function DecisionCard({ t, data, card }: { t: Dict; data: PanelData; card: Card }) {
  if (card.kind === "flagged") return <FlaggedCard t={t} data={data} d={card.d} />;
  if (card.kind === "allowed") return <AllowedCard t={t} data={data} a={card.a} rebuilt={card.rebuilt} />;
  return <NoDecisionCard t={t} e={data.events[card.seq]} verdict={card.verdict} />;
}

function Head({ t, title, e }: { t: Dict; title: string; e: Ev }) {
  return (
    <>
      <h3 className="text-[1.5rem] font-bold leading-tight tracking-[-0.02em]">{title}</h3>
      <p className="mt-1 text-ink-2">{t.decisions.meta(t.names.event[e[3]], e[2], t.names.city[e[4]] ?? e[4])}</p>
    </>
  );
}

/* Lo que el código hace de verdad con la decisión (pipeline.ts), dicho en una frase. */
function Did({ t, children }: { t: Dict; children: ReactNode }) {
  return (
    <div className="mt-5 max-w-[68ch] rounded-control bg-surface px-4 py-3">
      <p className="small font-semibold text-ink">{t.decisions.did.title}</p>
      <p className="mt-0.5">{children}</p>
    </div>
  );
}

function Evidence({ t, seq, score, reasons, remembered }: { t: Dict; seq: number; score: number; reasons: PanelReason[]; remembered: string }) {
  return (
    <>
      <h4 className="mt-7 font-semibold">{t.decisions.evidence(score)}</h4>
      <ul className="mt-3 flex flex-col gap-3">
        {reasons.map((r, i) => (
          <li key={i} className="flex flex-wrap gap-x-3 gap-y-1.5">
            <span className="w-7 shrink-0 font-semibold">+{r.points}</span>
            <span className="flex-1">
              <span className="font-medium">{t.names.signal[r.kind]}</span>
              <span className="small block">{t.decisions.from(t.names.agent[r.agent], r.fromSeq)}</span>
            </span>
            {r.fromSeq < seq && <span className={`${BADGE} max-sm:ml-10`}>{remembered}</span>}
          </li>
        ))}
      </ul>
    </>
  );
}

function didText(t: Dict, d: PanelDecision, e: Ev) {
  if (d.action === "ALERT") return t.decisions.did.alert;
  if (e[3] !== "login_fail") return t.decisions.did.freeze(e[2]);
  return d.reasons.some((r) => r.kind === "slow_campaign") ? t.decisions.did.subnet(e[6], subnetOf(e[6]), e[2]) : t.decisions.did.ip(e[6], e[2]);
}

function FlaggedCard({ t, data, d }: { t: Dict; data: PanelData; d: PanelDecision }) {
  const e = data.events[d.seq];
  // Solo la corrida 42 tiene traducciones de las explicaciones (están en i18n por número de evento).
  const tr = data.seed === 42 ? t.explanation[d.seq] : undefined;
  const text = (tr ?? d.explanation)?.replace(/\*+/g, ""); // el modelo escribe negritas en Markdown
  const model = (data.explainModel ?? "").split("/").pop() ?? "";
  const block = d.action === "BLOCK";
  return (
    <article className="scroll-mt-5">
      <Head t={t} title={t.decisions.head(block, d.seq)} e={e} />
      {!e[9] && (
        <p className="mt-3">
          <Status tone="warn" icon={<TriangleAlert className="size-[18px] shrink-0" strokeWidth={SW} aria-hidden />}>
            {block ? t.decisions.falseBlock : t.decisions.falseAlert}
          </Status>
        </p>
      )}
      <Did t={t}>{didText(t, d, e)}</Did>
      {text ? (
        <>
          <p className="mt-5 max-w-[68ch] leading-[1.65]">{text}</p>
          <p className="small mt-3 max-w-[68ch]">
            {t.decisions.modelNote(model)}
            {tr && t.decisions.translated ? ` ${t.decisions.translated}` : ""}
          </p>
          {data.seed === 42 && d.seq === 1653 && <p className="small mt-2 max-w-[68ch] font-medium text-ink">{t.decisions.nineAccounts}</p>}
          {!e[9] && <p className="small mt-2 max-w-[68ch] font-medium text-warn">{block ? t.decisions.wrongAttackerBlock : t.decisions.wrongAttacker}</p>}
        </>
      ) : (
        <p className="small mt-5 max-w-[68ch]">{t.decisions.noExplanation}</p>
      )}
      <Evidence t={t} seq={d.seq} score={d.score} reasons={d.reasons} remembered={t.decisions.remembered} />
      {d.trace && <TraceDetails t={t} data={data} d={d} trace={d.trace} />}
    </article>
  );
}

function AllowedCard({ t, data, a, rebuilt }: { t: Dict; data: PanelData; a: AllowedView; rebuilt: boolean }) {
  const e = data.events[a.seq];
  // Como con las alertas falsas, el error contrario también se dice: un paso del atacante que pasó sin alerta.
  const payout = e[3] === "payout";
  return (
    <article className="scroll-mt-5">
      <Head t={t} title={t.decisions.headAllowed(a.seq)} e={e} />
      {e[9] !== null && (
        <p className="mt-3">
          <Status tone="bad" icon={payout ? <CircleDollarSign className="size-[18px] shrink-0" strokeWidth={SW} aria-hidden /> : <span className="size-2.5 shrink-0 rounded-full bg-bad" aria-hidden />}>
            {payout ? t.decisions.attackerPayout(money(e[8])) : t.decisions.attackerStep}
          </Status>
        </p>
      )}
      <Did t={t}>{t.decisions.did.allow}</Did>
      <p className="mt-5 max-w-[68ch]">{a.score === 0 ? t.decisions.allowedZero : t.decisions.allowedText(a.score, ALERT_AT, BLOCK_AT)}</p>
      <p className="small mt-2 max-w-[68ch]">{rebuilt ? `${t.decisions.noTrace} ${t.decisions.rebuilt}` : t.decisions.noTrace}</p>
      {a.reasons.length > 0 && <Evidence t={t} seq={a.seq} score={a.score} reasons={a.reasons} remembered={rebuilt ? t.decisions.rememberedRebuilt : t.decisions.remembered} />}
    </article>
  );
}

function NoDecisionCard({ t, e, verdict }: { t: Dict; e: Ev; verdict: Verdict }) {
  const v = t.decisions.verdict;
  const text =
    verdict.kind === "prevented"
      ? verdict.via === "user"
        ? v.user(e[2], verdict.by)
        : verdict.via === "ip"
          ? v.ip(e[6], verdict.by)
          : v.subnet(subnetOf(e[6]), verdict.by)
      : verdict.kind === "memoryOnly"
        ? v.memoryOnly(ALERT_AT)
        : v.none;
  // memoryOnly sí pasó por el Investigador (casi siempre con un ALLOW que no quedó grabado): no es «sin decisión».
  const title = verdict.kind === "memoryOnly" ? t.decisions.headMemoryOnly(e[0]) : t.decisions.headNone(e[0]);
  return (
    <article className="scroll-mt-5">
      <Head t={t} title={title} e={e} />
      <Did t={t}>{text}</Did>
    </article>
  );
}

function Query({ t, text }: { t: Dict; text: string }) {
  return (
    <p className="small mt-1.5">
      {t.trace.query} <code className="break-words font-mono text-[14px] text-ink">{text}</code>
    </p>
  );
}

/* Lo que el Investigador hizo, en orden, con los identificadores para buscarlo en Meko. Las memorias y las consultas se
   reconstruyen de lo grabado (decision-data.ts): la corrida guardó cuántas señales volvieron, no cuáles. */
function TraceDetails({ t, data, d, trace }: { t: Dict; data: PanelData; d: PanelDecision; trace: NonNullable<PanelDecision["trace"]> }) {
  const n = (x: number) => x.toLocaleString("en-US");
  const [es, en] = trace.guide.split(/ \(|\)$/); // la guía titula cada patrón «español (english)»
  const guide = t.locale.startsWith("en") ? (en ?? es) : es;
  const recall = recallOf(data, d);
  const g = guideQuery(data, d);
  const entity = (x: string) => {
    const i = x.indexOf(":");
    return `${t.trace.entity[x.slice(0, i) as keyof Dict["trace"]["entity"]]} ${x.slice(i + 1)}`;
  };
  return (
    <details className="group mt-5">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 font-semibold text-brand [&::-webkit-details-marker]:hidden">
        <ChevronRight className="size-5 shrink-0 transition-transform group-open:rotate-90 motion-reduce:transition-none" strokeWidth={SW} aria-hidden />
        {t.trace.open}
      </summary>
      <ol className="mt-1 flex list-decimal flex-col gap-4 pl-7 text-[16px] marker:text-ink-2">
        <li>
          {d.memoryHits ? t.trace.recalled(d.memoryHits) : t.trace.recalledNone}
          <Query t={t} text={memoryQuery(data.events[d.seq])} />
          {recall.memories.length > 0 && (
            <>
              <ul className="mt-2.5 flex flex-col gap-2">
                {recall.memories.map((m) => (
                  <li key={`${m.seq}-${m.kind}`} className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                    <span className="font-mono text-[14px] text-ink-2">#{m.seq}</span>
                    <span className="font-medium">{t.names.signal[m.kind]}</span>
                    <span className="small">
                      {t.names.agent[m.agent]} · {entity(m.entity)}
                    </span>
                    {m.counted && <span className={BADGE}>{t.trace.counted}</span>}
                  </li>
                ))}
              </ul>
              <p className="small mt-2.5">
                {t.trace.rebuilt}
                {recall.memories.some((m) => m.counted) ? "" : ` ${t.trace.noneCounted}`}
              </p>
            </>
          )}
          {recall.missing.length > 0 && (
            <p className="small mt-1">{t.trace.missing(recall.missing.map((m) => `#${m.seq} (${t.names.signal[m.kind]})`).join(", "), recall.missing.length > 1, recall.missingAddedNothing)}</p>
          )}
          {recall.unknown && <p className="small mt-1">{t.trace.unknown(d.memoryHits, recall.total)}</p>}
        </li>
        <li>{t.trace.scored(d.score, d.action === "BLOCK" ? t.side.block : t.side.alert)}</li>
        <li>
          {t.trace.guide} <span className="font-semibold">{guide}</span>
          <Query t={t} text={g.query} />
          {g.reusedFrom !== null && <p className="small mt-1">{t.trace.reused(g.reusedFrom)}</p>}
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
