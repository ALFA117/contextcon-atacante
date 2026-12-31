"use client";

import { ArrowLeft } from "lucide-react";
import { ALERT_AT, BLOCK_AT } from "@/lib/agents/constants";
import type { SignalKind } from "@/lib/agents/types";
import type { EventType } from "@/lib/data/types";
import { money } from "@/lib/format";
import { Digits } from "../ui";
import type { Case } from "@/lib/live/session";
import { netOf } from "@/lib/live/web";
import { useCentro } from "./context";
import { Entity } from "./entity";
import { clock, plain, span } from "./format";

type Checked = "foreign_login" | "impossible_travel" | "new_device" | "device_shared" | "ip_known_bad" | "payout_after_change";
/** Lo que los vigilantes revisan de verdad en cada tipo de evento (src/lib/agents/watchers.ts). */
const CHECKS: Partial<Record<EventType, Checked[]>> = {
  login_ok: ["new_device", "device_shared", "foreign_login", "impossible_travel", "ip_known_bad"],
  payout: ["payout_after_change", "ip_known_bad"],
};

export function Cases() {
  const { t, snap, openCase, setOpenCase } = useCentro();
  const open = snap.cases.find((c) => c.seq === openCase);
  if (open) return <Detail c={open} />;
  const todo = snap.cases.filter((c) => c.status === "open").length;
  return (
    <div className="cc-scroll">
      <Ending />
      <p className="mini dim border-b border-line px-4 py-2">{snap.cases.length ? t.cases.open(todo) : t.cases.empty}</p>
      <ul>
        {snap.cases.map((c) => (
          <Line key={c.seq} c={c} onOpen={() => setOpenCase(c.seq)} />
        ))}
      </ul>
    </div>
  );
}

function Line({ c, onOpen }: { c: Case; onOpen: () => void }) {
  const { t, lang } = useCentro();
  const act = c.decision.action as "ALERT" | "BLOCK";
  const top = c.decision.reasons.reduce((a, b) => (b.points > a.points ? b : a));
  return (
    <li className="border-b border-line">
      <button type="button" onClick={onOpen} className="grid w-full cursor-pointer grid-cols-[1fr_auto] gap-x-3 px-4 py-2 text-left hover:bg-surface">
        <span>
          <b className={`font-semibold ${act === "BLOCK" ? "text-bad" : "text-warn"}`}>{t.cases.head[act]}</b> <span className="id">{c.event.userId}</span> {t.type[c.event.type].toLowerCase()}
        </span>
        <span className="mini dim"><Digits>{clock(lang, c.event.ts)}</Digits></span>
        <span className="mini dim">{t.signal[top.kind]}</span>
        <span className={`mini text-right ${c.status === "open" ? "font-semibold" : "dim"}`}>{t.cases.status[c.status]}</span>
      </button>
    </li>
  );
}

function Detail({ c }: { c: Case }) {
  const { t, lang, snap, store, setOpenCase } = useCentro();
  const { event: e, decision: d } = c;
  const act = d.action as "ALERT" | "BLOCK";
  const said = new Set<string>(d.reasons.map((r) => r.kind));
  const clear = (CHECKS[e.type] ?? []).filter((k) => !said.has(k) && !(k === "device_shared" && said.has("device_farm")));
  const next = snap.cases.findLast((x) => x.status === "open" && x.seq !== c.seq);
  const wasAttacker = c.truth;
  const right = wasAttacker === (c.status === "confirmed");
  const source = e.type === "login_fail";
  return (
    <div className="cc-scroll" key={c.seq}>
      <button type="button" className="cc-btn ml-1 mt-1" data-plain onClick={() => setOpenCase(null)}>
        <ArrowLeft aria-hidden className="size-4" strokeWidth={2} /> {t.cases.back}
      </button>
      <div className="px-4 pb-5 pt-1">
        <h2 className="big">
          <span className={act === "BLOCK" ? "text-bad" : "text-warn"}>{t.cases.head[act]}</span>: {t.type[e.type].toLowerCase()}
          {e.amount !== undefined && ` ${money(e.amount)}`}
        </h2>
        <p className="mt-1.5 flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <Entity id={`user:${e.userId}`} />
          <Entity id={`device:${e.deviceId}`} />
          <Entity id={source ? `ip:${e.ip}` : `subnet:${netOf(e.ip)}`} />
          <span className="mini dim"><Digits>{clock(lang, e.ts)}</Digits></span>
        </p>

        <ol className="mt-3 border-t border-line-strong" aria-label={t.cases.sum}>
          {d.reasons.map((r, i) => {
            const at = snap.events[r.fromSeq];
            const old = r.fromSeq !== e.seq && at;
            return (
              <li key={i} className="grid grid-cols-[1fr_auto] gap-x-4 border-t border-line py-2 first:border-t-0">
                <span>{t.signal[r.kind]}</span>
                <span className="font-semibold tabular-nums">+{r.points}</span>
                <span className="mini dim">
                  {t.agents.names[r.agent]}, {old ? <mark className="cc-mark">{t.cases.from.memory(span(lang, Date.parse(e.ts) - Date.parse(at.ts)))}</mark> : t.cases.from.now}
                </span>
              </li>
            );
          })}
          <li className="grid grid-cols-[1fr_auto] items-baseline gap-x-4 border-t border-ink pb-2 pt-1.5">
            <b className="font-semibold">{t.cases.sum}</b>
            <b className="big tabular-nums">{d.score}</b>
            <span className="mini dim">{t.cases.rule(ALERT_AT, BLOCK_AT)}</span>
          </li>
        </ol>
        {clear.length > 0 && (
          <p className="mini dim border-t border-line pt-2">
            {t.cases.clear} {clear.map((k) => t.short[k as Checked & SignalKind]).join(", ")}.
          </p>
        )}

        {c.status === "open" ? (
          <div className="cc-decide -mx-4 mt-4 px-4 py-3" role="group" aria-labelledby="cc-decide">
            <p id="cc-decide" className="font-semibold">{t.cases.ask}</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button type="button" className="cc-btn xl:min-h-10" data-main onClick={() => store.confirm(c.seq)}>{t.cases.confirm} <kbd>1</kbd></button>
              <button type="button" className="cc-btn xl:min-h-10" onClick={() => store.release(c.seq)}>{t.cases.release} <kbd>2</kbd></button>
            </div>
          </div>
        ) : (
          <div className="mt-4 border-t border-line-strong pt-3" role="status">
            <p className="font-semibold">{t.cases.status[c.status]}</p>
            <p className="mt-1">
              {c.status === "released" ? t.cases.did.released(source ? e.ip : e.userId, c.setAside) : source ? t.cases.did.source(e.ip) : t.cases.did.user(e.userId)}
            </p>
            {c.status === "confirmed" && <p className="mt-1">{c.learned.length ? c.learned.map((p) => t.cases.did.learned(plain(p.entity))).join(" ") : repeats(c, snap.known) ?? t.cases.did.nothing}</p>}
            {wasAttacker !== null && (
              <p className="mt-2">
                <b className={`font-semibold ${right ? "" : "text-bad"}`}>{right ? t.cases.truth.right : t.cases.truth.wrong}</b> {wasAttacker ? t.cases.truth.attacker : t.cases.truth.customer}
              </p>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              {next && <button type="button" className="cc-btn" data-main onClick={() => setOpenCase(next.seq)}>{t.cases.next}</button>}
              <button type="button" className="cc-btn" onClick={() => (c.status === "confirmed" ? store.release(c.seq) : store.confirm(c.seq))}>{t.cases.did.undo}</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  /** El patrón de este caso ya se había aprendido en otro: no se repite, pero tampoco se dice que no deja nada. */
  function repeats(x: Case, known: typeof snap.known) {
    const mine = [`device:${x.event.deviceId}`, `subnet:${netOf(x.event.ip)}`, `ip:${x.event.ip}`];
    const p = x.decision.reasons.some((r) => ["device_farm", "slow_campaign", "ip_bruteforce", "known_pattern"].includes(r.kind)) && known.find((k) => mine.includes(k.entity));
    return p ? t.cases.did.already(plain(p.entity)) : null;
  }
}

/** Qué pasó al terminar, y la invitación a comprobar si se aprendió algo. */
function Ending() {
  const { t, snap, store } = useCentro();
  if (snap.status !== "ended") return null;
  return (
    <div className="border-b border-line-strong bg-surface px-4 py-3" role="status">
      <p>{snap.source === "file" ? t.end.file : snap.back ? t.end.week2(snap.back.knew.farmAccountsEntered, snap.back.forgot.farmAccountsEntered) : t.end.run(snap.known.length)}</p>
      {snap.source === "run" && (
        <button type="button" className="cc-btn mt-2.5" data-main onClick={() => store.weekLater()}>{t.end.next}</button>
      )}
    </div>
  );
}
