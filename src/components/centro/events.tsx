"use client";

import { useState } from "react";
import type { StreamStep } from "@/lib/agents/pipeline";
import { money } from "@/lib/format";
import { Digits } from "../ui";
import { VISITOR } from "@/lib/live/attack";
import { netOf } from "@/lib/live/web";
import { useCentro } from "./context";
import { Entity } from "./entity";
import { clock } from "./format";

const TONE = { block: "font-semibold text-bad", prevented: "font-semibold text-bad", alert: "font-semibold text-warn", signal: "", pass: "dim" };

export function Events() {
  const { t, lang, snap } = useCentro();
  const [all, setAll] = useState(false);
  const c = t.events.cols;
  const rows = all ? snap.recent.map((step) => ({ step, quiet: 0 })) : snap.feed;
  return (
    <>
      <div className="flex min-h-11 items-center justify-between gap-4 px-4">
        <h2>{t.events.title}</h2>
        <label className="mini flex min-h-11 cursor-pointer items-center gap-2 xl:min-h-10">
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
                <span role="cell">{t.events.quiet(r.quiet)}</span>
              </div>
            ) : (
              <Row key={r.step.event.seq} step={r.step} lang={lang} />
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

function Row({ step, lang }: { step: StreamStep; lang: "es" | "en" }) {
  const { t, snap } = useCentro();
  const { event: e, decision, signals, by } = step;
  const device = `device:${e.deviceId}`;
  const net = `subnet:${netOf(e.ip)}`;
  // Ya lo había escrito un agente a propósito de otra cuenta.
  const known = (hub: string) => snap.web.edges.some((x) => x.hub === hub && x.seq < e.seq && x.user !== `user:${e.userId}`);
  // Una sola columna: el aparato, o la red cuando es lo que cuenta (un intento fallido, o una red que ya se conocía).
  const hub = e.type === "login_fail" || (known(net) && !known(device)) ? net : device;
  const result = by !== null ? "prevented" : decision?.action === "BLOCK" ? "block" : decision?.action === "ALERT" ? "alert" : signals.length ? "signal" : "pass";
  return (
    <div role="row" className="cc-ev" data-new={snap.speed === "normal" || undefined}>
      <span role="cell" className="mini dim whitespace-nowrap"><Digits>{clock(lang, e.ts)}</Digits></span>
      <span role="cell" className="min-w-0"><Entity id={`user:${e.userId}`} /></span>
      <span role="cell" className={`truncate ${by !== null ? "line-through" : ""}`}>
        {t.type[e.type]}
        {e.amount !== undefined && <> <Digits>{money(e.amount)}</Digits></>}
        {e.attackId?.startsWith(VISITOR) && <b className="mini ml-1.5 font-semibold">{t.events.yours}</b>}
      </span>
      <span role="cell" data-result className={`mini text-right ${TONE[result]}`}>{t.events.result[result]}</span>
      <span role="cell" data-hub><Entity id={hub} known={known(hub)} /></span>
    </div>
  );
}
