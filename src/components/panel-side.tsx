"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { EyeOff, ShieldBan, TriangleAlert, Waypoints } from "lucide-react";
import { type Dict } from "@/lib/i18n";
import { money, type Ev } from "./panel-data";
import { SW, type RunView } from "./panel-state";

export function Side({
  t,
  title,
  sub,
  tone,
  state,
  events,
  v,
  cursor,
}: {
  t: Dict;
  title: string;
  sub: string;
  tone: "silo" | "meko";
  state: { stolen: number; blocks: number; alerts: number };
  events: Ev[];
  v: RunView;
  cursor: number;
}) {
  const recent = events.slice(Math.max(0, cursor - 7), cursor + 1).reverse();
  const [flash, setFlash] = useState(0);
  const prev = useRef(state.stolen);
  useEffect(() => {
    if (state.stolen > prev.current) setFlash((f) => f + 1);
    prev.current = state.stolen;
  }, [state.stolen]);
  const meko = tone === "meko";

  return (
    <section aria-label={title} className={`block relative flex min-w-0 flex-col overflow-hidden md:col-span-1 lg:col-span-3 ${meko ? "bg-ok-soft" : "bg-paper-2"}`}>
      <AnimatePresence>
        {flash > 0 && (
          <motion.span key={flash} aria-hidden className="pointer-events-none absolute inset-0 z-10 bg-bad" initial={{ opacity: 0.55 }} animate={{ opacity: 0 }} transition={{ duration: 0.7, ease: "easeOut" }} />
        )}
      </AnimatePresence>
      <div className={`flex items-center gap-3 border-b-[3px] border-ink px-5 py-3 ${meko ? "bg-ok" : "bg-paper"}`}>
        <span className="brut-sm grid size-10 shrink-0 place-items-center bg-paper">
          {meko ? <Waypoints className="size-5" strokeWidth={SW} aria-hidden /> : <EyeOff className="size-5" strokeWidth={SW} aria-hidden />}
        </span>
        <div className="min-w-0">
          <h2 className="t-title text-xl uppercase">{title}</h2>
          <p className="text-[14px]">{sub}</p>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2 p-4">
        <Stat label={t.side.stolen} value={money(state.stolen)} tone={state.stolen > 0 ? "bad" : undefined} />
        <Stat label={t.side.blocks} value={String(state.blocks)} />
        <Stat label={t.side.alerts} value={String(state.alerts)} />
      </div>
      <ul className="t-num flex flex-col gap-1 px-4 pb-4 text-[13px]" aria-live="off">
        {recent.length === 0 && <li className="py-6 text-center text-[15px] text-ink-2">{t.side.waiting}</li>}
        {recent.map((e) => {
          const d = v.bySeq.get(e[0]);
          const stopped = v.prevented.has(e[0]);
          const attack = e[9];
          return (
            <li
              key={e[0]}
              className={`flex min-h-7 items-center gap-2 rounded-[4px] border-2 px-2 ${
                d?.action === "BLOCK" ? "border-ink bg-ok font-bold" : d?.action === "ALERT" ? "border-ink bg-warn font-bold" : attack ? "border-ink bg-bad-soft" : "border-transparent"
              } ${stopped && !d ? "line-through" : ""}`}
            >
              <span className="w-11 shrink-0">#{e[0]}</span>
              {attack ? <span className="size-2 shrink-0 rotate-45 border-[1.5px] border-ink bg-bad" title={t.side.attackerEvent} /> : <span className="size-1.5 shrink-0 rounded-full bg-ink-2" />}
              <span className="truncate">
                {t.names.event[e[3]]} · {e[2]}
                {e[3] === "payout" ? ` · ${money(e[8])}` : ""}
              </span>
              <span className="ml-auto flex shrink-0 items-center gap-1">
                {d?.action === "BLOCK" && (
                  <>
                    <ShieldBan className="size-3.5" strokeWidth={SW} aria-hidden /> {t.side.block}
                  </>
                )}
                {d?.action === "ALERT" && (
                  <>
                    <TriangleAlert className="size-3.5" strokeWidth={SW} aria-hidden /> {t.side.alert}
                  </>
                )}
                {!d && stopped && t.side.stopped}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: "bad" }) {
  return (
    <div className={`brut-sm px-2.5 py-2 ${tone === "bad" ? "bg-bad" : "bg-paper"}`}>
      <p className="t-tag">{label}</p>
      <motion.p key={value} initial={{ scale: tone ? 1.12 : 1 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 500, damping: 22 }} className="t-num origin-left text-xl font-bold sm:text-2xl">
        {value}
      </motion.p>
    </div>
  );
}
