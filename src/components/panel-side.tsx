"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { type Dict } from "@/lib/i18n";
import { AccountsBoard, accountsAt } from "./accounts-board";
import { money, type Ev } from "./panel-data";
import { type RunView } from "./panel-state";

/* Media pantalla por sistema: a oscuras los agentes solos, con la luz prendida los que comparten memoria. */
export function Side({ t, title, sub, tone, state, events, users, v, cursor }: {
  t: Dict;
  title: string;
  sub: string;
  tone: "silo" | "meko";
  state: { stolen: number; blocks: number; alerts: number };
  events: Ev[];
  users: string[];
  v: RunView;
  cursor: number;
}) {
  const recent = events.slice(Math.max(0, cursor - 3), cursor + 1).reverse();
  const [flash, setFlash] = useState(0);
  const prev = useRef(state.stolen);
  useEffect(() => {
    if (state.stolen > prev.current) setFlash((f) => f + 1);
    prev.current = state.stolen;
  }, [state.stolen]);
  const meko = tone === "meko";

  return (
    <section aria-label={title} className={`relative flex min-w-0 flex-col gap-4 overflow-hidden px-4 py-6 sm:px-8 sm:py-7 ${meko ? "bg-ok-soft text-ink lg:pr-[max(2rem,calc((100vw-1320px)/2+24px))]" : "bg-ink text-paper lg:pl-[max(2rem,calc((100vw-1320px)/2+24px))]"}`}>
      <AnimatePresence>
        {flash > 0 && <motion.span key={flash} aria-hidden className="pointer-events-none absolute inset-0 z-10 bg-bad" initial={{ opacity: 0.6 }} animate={{ opacity: 0 }} transition={{ duration: 0.7, ease: "easeOut" }} />}
      </AnimatePresence>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div>
          <h3 className="t-title text-2xl sm:text-3xl">{title}</h3>
          <p>{sub}</p>
        </div>
        <p className="flex gap-5 font-bold">
          <span>
            <b className="t-num text-xl">{state.blocks}</b> {t.side.blocks.toLowerCase()}
          </span>
          <span>
            <b className="t-num text-xl">{state.alerts}</b> {t.side.alerts.toLowerCase()}
          </span>
        </p>
      </div>
      <p className="flex items-baseline gap-3">
        <motion.span key={state.stolen} initial={{ scale: state.stolen ? 1.06 : 1 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 420, damping: 20 }} className={`t-display t-money block origin-left ${meko ? "" : state.stolen ? "text-bad" : ""}`}>
          {money(state.stolen)}
        </motion.span>
        <span className="font-bold">{t.side.stolen.toLowerCase()}</span>
      </p>
      <AccountsBoard t={t} users={users} tiles={accountsAt(events, v, cursor)} active={cursor >= 0 ? events[cursor][2] : null} label={t.board.label(title)} />
      <ul className="t-num flex min-h-[124px] flex-col text-[13px]" aria-live="off">
        {recent.length === 0 && <li className="text-[15px]">{t.side.waiting}</li>}
        {recent.map((e, i) => {
          const d = v.bySeq.get(e[0]);
          const stopped = v.prevented.has(e[0]);
          return (
            <li key={e[0]} className={`flex min-h-[31px] items-center gap-2 border-t border-current/25 ${i > 1 ? "opacity-75" : ""} ${d || e[9] ? "font-bold opacity-100" : ""}`}>
              <span className="w-12 shrink-0">#{e[0]}</span>
              {e[9] && <span className="size-2.5 shrink-0 rotate-45 border-[1.5px] border-ink bg-bad" title={t.side.attackerEvent} />}
              <span className={`truncate ${stopped && !d ? "line-through" : ""}`}>
                {t.names.event[e[3]]} · {e[2]}
                {e[3] === "payout" ? ` · ${money(e[8])}` : ""}
              </span>
              {(d || stopped) && (
                <span className={`ml-auto shrink-0 rounded-[3px] px-1.5 text-ink ${d?.action === "ALERT" ? "bg-warn" : "bg-ok"}`}>{d?.action === "BLOCK" ? t.side.block : d?.action === "ALERT" ? t.side.alert : t.side.stopped}</span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
