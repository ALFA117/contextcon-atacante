"use client";

import { useState } from "react";
import type { StreamStep } from "@/lib/agents/pipeline";
import { money } from "@/lib/format";
import { Digits } from "../ui";
import { VISITOR } from "@/lib/live/attack";
import { onHold } from "@/lib/live/session";
import { netOf } from "@/lib/live/web";
import { useCentro } from "./context";
import { Entity } from "./entity";
import { clock } from "./format";

const TONE = { block: "font-semibold text-bad", prevented: "font-semibold text-bad", alert: "font-semibold text-warn", held: "", signal: "", pass: "dim" };

export function Events() {
  const { t, snap } = useCentro();
  const [all, setAll] = useState(false);
  const c = t.events.cols;
  const rows = all ? snap.recent.map((step) => ({ step, quiet: 0, stopped: 0, held: 0 })) : snap.feed;
  return (
    <>
      <div className="flex min-h-11 items-center justify-between gap-4 px-4 xl:min-h-10">
        <h2>{t.events.title}</h2>
        <label className="mini flex min-h-11 cursor-pointer items-center gap-2 xl:min-h-0">
          <input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} className="size-4 accent-ink" />
          {t.events.all}
        </label>
      </div>
      <div role="table" aria-label={t.events.title} className="flex min-h-0 flex-1 flex-col border-t border-line-strong">
        <div role="row" className="cc-head mini dim min-h-7! border-b border-line">
          {[c.time, c.user, c.what, c.device, c.result].map((x) => (
            <span role="columnheader" key={x}>{x}</span>
          ))}
        </div>
        <div role="rowgroup" className="cc-scroll" tabIndex={0} aria-label={t.events.title}>
          {!rows.length && <p className="dim max-w-[44ch] p-4">{t.events.empty}</p>}
          {rows.map((r) =>
            r.quiet ? (
              <div role="row" key={`q${r.step.event.seq}`} className="mini dim flex min-h-7 items-center border-b border-line px-4 xl:min-h-[22px]">
                <span role="cell" aria-colspan={5}>{t.events.quiet(r.quiet, r.stopped, r.held)}</span>
              </div>
            ) : (
              <Row key={r.step.event.seq} step={r.step} />
            ),
          )}
        </div>
      </div>
      <p className="mini dim border-t border-line px-4 py-2">
        {t.events.known}
      </p>
    </>
  );
}

function Row({ step }: { step: StreamStep }) {
  const { t, lang, snap, reading, setOpenCase, setView, focusNext } = useCentro();
  const { event: e, decision, signals, by } = step;
  const device = `device:${e.deviceId}`;
  const net = `subnet:${netOf(e.ip)}`;
  // Ya lo había escrito un agente a propósito de otra cuenta.
  const known = (hub: string) => snap.web.edges.some((x) => x.hub === hub && x.seq < e.seq && x.user !== `user:${e.userId}`) || snap.remembered.some((p) => p.entity.replace(/^ip:(.*)\.\d+$/, "subnet:$1") === hub);
  // Una sola columna: el aparato, o la red cuando es lo que cuenta (un intento fallido, o una red que ya se conocía).
  const hub = e.type === "login_fail" || (known(net) && !known(device)) ? net : device;
  const result = onHold(snap.events, by) ? "held" : by !== null ? "prevented" : decision?.action === "BLOCK" ? "block" : decision?.action === "ALERT" ? "alert" : signals.length || e.type === "login_fail" ? "signal" : "pass"; // «No entró» ya lo dice todo
  // El motivo que más pesa va junto a la acción; en los cambios de datos, la acción ya lo dice.
  const top = signals.length ? signals.reduce((a, b) => (b.severity > a.severity ? b : a)) : null;
  const why = top && t.events.why[top.kind];
  const mine = e.attackId?.startsWith(VISITOR);
  const seq = by ?? (result === "block" || result === "alert" ? e.seq : null);
  return (
    <div role="row" className="cc-ev" data-new={snap.speed === "normal" || undefined} data-on={(seq !== null && seq === reading && by === null) || undefined}>
      <span role="cell" className="mini dim whitespace-nowrap"><Digits>{clock(lang, e.ts)}</Digits></span>
      <span role="cell" className="min-w-0"><Entity id={`user:${e.userId}`} /></span>
      <span role="cell" title={top ? t.signal[top.kind] : undefined} className="flex min-w-0 items-baseline max-xl:flex-wrap">
        <span className={`${mine && !why && e.amount === undefined ? "min-w-0 truncate" : "shrink-0 whitespace-nowrap"} ${by !== null ? "line-through" : ""}`}>
          {t.events.did[e.type]}
          {e.amount !== undefined && <> <Digits>{money(e.amount)}</Digits></>}
        </span>
        {why && <span className="dim min-w-0 truncate whitespace-pre max-xl:mr-1">, {why}</span>}
        {mine && <b className="mini shrink-0 xl:ml-1 font-semibold">{t.events.yours}</b>}
      </span>
      <span role="cell" data-hub><Entity id={hub} known={known(hub)} /></span>
      <span role="cell" data-result className={`mini ${TONE[result]}`}>
        {seq === null ? t.events.result[result] : (
          <button type="button" aria-label={t.events.open(t.events.result[result])} onClick={() => (setOpenCase(seq), setView("cases"), focusNext("cc-caso"))}>{t.events.result[result]}</button>
        )}
      </span>
    </div>
  );
}
