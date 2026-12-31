"use client";

import { Plus, X } from "lucide-react";
import { useState } from "react";
import { money } from "@/lib/format";
import { QUIET_HOURS } from "@/lib/live/attack";
import { verdict, type Outcome, type VisitorAttack } from "@/lib/live/session";
import { TRY } from "@/lib/try-i18n";
import { addMove, canAdd, CUSTOMERS, MAX_MOVES, MOVE_KINDS, PLAN_IDS, PLANS, removeMove, WAITS, type Attack as Plan, type Origin, type PlanId } from "@/lib/try-plans";
import type { EventType } from "@/lib/data/types";
import { arrowRadio } from "../arrow-radio";
import { useCentro } from "./context";

const KIND = { login_fail: "guess", login_ok: "login", email_change: "email", password_change: "password", mfa_change: "password", payout: "payout" } as const satisfies Record<EventType, string>;

export function Attack() {
  const { t, lang, store, snap } = useCentro();
  const y = TRY[lang];
  const [plan, setPlan] = useState<PlanId | "own">("phone");
  const [a, setA] = useState<Plan>(PLANS.phone);
  const [building, setBuilding] = useState(false);
  // La nota habla de esta corrida y de este ataque: si cambia cualquiera de los dos, ya no aplica.
  const [said, setSaid] = useState<{ run: number; text: string } | null>(null);
  const note = said?.run === snap.run ? said.text : null;
  const setNote = (text: string | null) => setSaid(text === null ? null : { run: snap.run, text });
  const [busy, setBusy] = useState(false);
  const change = (next: Partial<Plan>) => (setNote(null), setA((p) => ({ ...p, ...next })));

  const launch = async () => {
    setBusy(true);
    const r = await store.attack(a);
    setBusy(false);
    setNote("need" in r ? t.attack.none(r.need, r.have, snap.source === "file") : r.skipped ? t.attack.skipped(r.skipped) : null);
    if ("skipped" in r) setBuilding(false);
  };

  if (snap.visitor && !building) return <Result v={snap.visitor} note={note} onAgain={() => (setBuilding(true), setNote(null))} />;

  const order = [...new Set(a.moves.map((m) => m.who))];
  return (
    <div className="cc-scroll px-4 pt-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2>{t.attack.title}</h2>
        {snap.visitor && <button type="button" className="cursor-pointer font-semibold underline underline-offset-2 max-xl:min-h-11" onClick={() => (setBuilding(false), setNote(null))}>{t.attack.mine}</button>}
      </div>
      <p className="mt-1">{t.attack.lead}</p>

      <div role="radiogroup" aria-label={y.plans.label} onKeyDown={arrowRadio} className="mt-3 border-t border-line-strong">
        {[...PLAN_IDS, "own" as const].map((id) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={plan === id}
            tabIndex={plan === id ? 0 : -1}
            onClick={() => (setNote(null), setPlan(id), setA(id === "own" ? { ...a, moves: [] } : PLANS[id]))}
            className="grid w-full cursor-pointer grid-cols-[16px_1fr] gap-x-2.5 border-b border-line py-2 text-left hover:bg-surface"
          >
            <span aria-hidden className={`mt-0.5 size-3.5 rounded-full border ${plan === id ? "border-[4.5px] border-ink" : "border-line-strong"}`} />
            <span>
              <b className="font-semibold">{y.plans[id].t}</b>
              <span className="mini dim block">{y.plans[id].d}</span>
            </span>
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-3">
        <Pair label={y.origin} value={a.origin} options={(["abroad", "mexico"] as Origin[]).map((o) => [o, y.origins[o]])} onChange={(origin) => change({ origin })} />
        <Pair label={y.wait} value={a.waitMin} options={WAITS.map((w) => [w, y.waits[w]])} onChange={(waitMin) => change({ waitMin })} />
      </div>
      {a.origin === "abroad" && a.moves.some((m) => m.kind === "login") && <p className="mini dim mt-2">{t.attack.quiet(QUIET_HOURS)}</p>}

      <h3 className="mt-4 font-semibold">{y.moves.title(a.moves.length, MAX_MOVES)}</h3>
      {!a.moves.length && <p className="dim mt-1">{y.moves.empty}</p>}
      <ol className="mt-1">
        {a.moves.map((m, i) => {
          const what = y.moves.did[m.kind](t.attack.who(order.indexOf(m.who) + 1), money(CUSTOMERS[m.who].payout));
          return (
            <li key={`${m.kind}-${m.who}-${i}`} className="flex min-h-9 items-center gap-2 border-b border-line xl:min-h-7">
              <span className="dim w-4 text-right tabular-nums">{i + 1}</span>
              <span className="min-w-0 flex-1">{what}</span>
              <button type="button" aria-label={y.moves.remove(i + 1, what)} onClick={() => change({ moves: removeMove(a.moves, i) })} className="dim grid size-11 cursor-pointer place-items-center hover:text-ink xl:size-7">
                <X aria-hidden className="size-4" strokeWidth={2} />
              </button>
            </li>
          );
        })}
      </ol>
      <p className="mini dim mt-3">{y.moves.add}</p>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {MOVE_KINDS.map((k) => (
          <button key={k} type="button" disabled={!canAdd(a.moves, k)} onClick={() => change({ moves: addMove(a.moves, k) })} className="cc-btn">
            <Plus aria-hidden className="size-3.5" strokeWidth={2.25} /> {y.moves.adds[k]}
          </button>
        ))}
      </div>

      <div className="cc-decide -mx-4 mt-4 px-4 py-3">
        <button type="button" className="cc-btn w-full xl:min-h-10" data-main disabled={!a.moves.length || busy} onClick={launch}>{t.attack.launch}</button>
        <p role="status" className="empty:hidden mt-2">{note}</p>
      </div>
    </div>
  );
}

function Pair<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: (readonly [T, string])[]; onChange: (v: T) => void }) {
  return (
    <div>
      <p className="mini dim mb-1" aria-hidden>{label}</p>
      <div role="radiogroup" aria-label={label} onKeyDown={arrowRadio} className="cc-pair">
        {options.map(([v, text]) => (
          <button key={v} type="button" role="radio" aria-checked={v === value} tabIndex={v === value ? 0 : -1} onClick={() => onChange(v)}>{text}</button>
        ))}
      </div>
    </div>
  );
}

function Result({ v, note, onAgain }: { v: VisitorAttack; note: string | null; onAgain: () => void }) {
  const { t, lang, store } = useCentro();
  const did = TRY[lang].moves.did;
  const done = v.moves.every((m) => m.shared !== null);
  const stopIn = (side: "shared" | "alone") => v.moves.findIndex((m) => m[side] === "block" || m[side] === "prevented");
  const solo = stopIn("alone");
  const end = verdict(v);
  const stop = end.kind === "caught" ? end.step : -1;
  const passed = (o: Outcome | null) => o === "pass" || o === "alert";
  const took = (side: "shared" | "alone") => v.moves.reduce((sum, m) => sum + (passed(m[side]) ? m.amount : 0), 0);
  // Ya había entrado a esa cuenta cuando lo detuvieron: que lo frenen al entrar no cuenta.
  const wasIn = solo >= 0 && v.moves.slice(0, solo).some((m) => m.type === "login_ok" && m.userId === v.moves[solo].userId && passed(m.alone));
  const fails = v.moves.filter((m) => m.type === "login_fail");
  const cell = (m: (typeof v.moves)[number], side: "shared" | "alone", o = m[side]) =>
    m.hold[side] ? <span>{t.events.result.held}</span> : m.type === "login_fail" && passed(o) ? <span>{t.attack.outcome[o === "alert" ? "warned" : "failed"]}</span> : o === null ? <span className="dim">{t.attack.waiting}</span> : <span className={o === "block" || o === "prevented" ? "font-semibold text-bad" : o === "alert" ? "font-semibold text-warn" : ""}>{t.attack.outcome[o]}</span>;
  return (
    <div className="cc-scroll px-4 pb-5 pt-3">
      <h2>{t.attack.title}</h2>
      <div role="status" className="mt-1">
        {done ? (
          <>
            <p className="big">{end.kind === "caught" ? t.attack.caught(end.step + 1) : end.kind === "held" ? t.attack.held(end.userId, end.warned) : t.attack[end.kind]}</p>
            {(took("shared") > 0 || took("alone") > 0) && <p>{t.attack.took(money(took("shared")), money(took("alone")))}</p>}
            {stop >= 0 && solo >= 0 && !v.moves[solo].hold.alone && !took("alone") && <p>{t.attack.aloneToo(solo + 1, solo === stop, wasIn)}</p>}
            {stop < 0 && v.origin === "mexico" && fails.length > 0 && !fails.some((m) => m.foreign) && <p>{t.attack.domestic}</p>}
          </>
        ) : (
          <>
            {stop >= 0 && <p className="big">{t.attack.caught(stop + 1)}</p>}
            <p>{t.attack.going}</p>
          </>
        )}
        {note && <p className="dim mt-1">{note}</p>}
      </div>
      {!done && <button type="button" className="cc-btn mt-2.5" onClick={() => void store.skipAttack()}>{t.attack.skip}</button>}
      <table className="mt-3 w-full border-collapse text-left">
        <caption className="sr-only">{t.attack.steps}</caption>
        <thead>
          <tr className="mini dim border-b border-line-strong">
            <th scope="col" className="py-1.5 pr-2 font-normal">{t.attack.step}</th>
            <th scope="col" className="py-1.5 pr-2 font-normal">{t.attack.shared}</th>
            <th scope="col" className="py-1.5 font-normal">{t.attack.alone}</th>
          </tr>
        </thead>
        <tbody>
          {v.moves.map((m, i) => (
            <tr key={m.eventId} className="border-b border-line align-top">
              <td className="py-1.5 pr-3">{i + 1}. {did[KIND[m.type]](m.userId, money(m.amount))}</td>
              <td className="mini py-1.5 pr-3">{cell(m, "shared")}</td>
              <td className="mini py-1.5">{cell(m, "alone")}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {v.origin === "abroad" && v.moves.some((m) => m.type === "login_ok") && <p className="mini dim mt-3">{t.attack.quiet(QUIET_HOURS)}</p>}
      <button type="button" className="cc-btn mt-4" onClick={onAgain}>{t.attack.again}</button>
    </div>
  );
}
