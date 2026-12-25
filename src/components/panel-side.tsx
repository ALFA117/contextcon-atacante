"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { type Dict } from "@/lib/i18n";
import { AccountsBoard, accountsAt } from "./accounts-board";
import { money, type Ev } from "./panel-data";
import { type RunView } from "./panel-state";

/* Un panel por sistema, con la misma estructura, para comparar de un vistazo: cifra, cuentas y últimos eventos.
   `end` es lo robado al terminar la corrida: antes de reproducir se ve, para que la diferencia no espere a la repetición;
   después se oculta sin quitarle su lugar, para que los tableros no salten. */
export function Side({ t, title, sub, tone, state, end, events, users, v, cursor }: {
  t: Dict;
  title: string;
  sub: string;
  tone: "silo" | "meko";
  state: { stolen: number; blocks: number; alerts: number };
  end: number;
  events: Ev[];
  users: string[];
  v: RunView;
  cursor: number;
}) {
  const recent = events.slice(Math.max(0, cursor - 2), cursor + 1).reverse();
  const [flash, setFlash] = useState(0);
  const prev = useRef(state.stolen);
  useEffect(() => {
    if (state.stolen > prev.current) setFlash((f) => f + 1);
    prev.current = state.stolen;
  }, [state.stolen]);
  const meko = tone === "meko";

  return (
    <section aria-label={title} className="panel relative flex min-w-0 flex-col gap-6 overflow-hidden p-5 sm:p-7">
      <AnimatePresence>
        {flash > 0 && <motion.span key={flash} aria-hidden className="pointer-events-none absolute inset-0 z-10 bg-bad" initial={{ opacity: 0.22 }} animate={{ opacity: 0 }} transition={{ duration: 0.8, ease: "easeOut" }} />}
      </AnimatePresence>
      <div>
        <h3 className={`h3 ${meko ? "text-brand" : ""}`}>{title}</h3>
        <p className="small">{sub}</p>
      </div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <p className="flex items-baseline gap-2.5">
          <span className={`fig-1 ${state.stolen ? "text-bad" : meko ? "memo -my-[0.06em]" : ""}`}>{money(state.stolen)}</span>
          <span className="font-medium">{t.side.stolen}</span>
        </p>
        <p className="small">
          {t.side.counts(state.blocks, state.alerts)}
        </p>
        <p className={`small basis-full ${cursor < 0 ? "" : "invisible"}`} aria-hidden={cursor >= 0}>
          {t.side.end(money(end))}
        </p>
      </div>
      <AccountsBoard t={t} users={users} tiles={accountsAt(events, v, cursor)} active={cursor >= 0 ? events[cursor][2] : null} label={t.board.label(title)} />
      <ul className="flex min-h-[108px] flex-col text-[15px]" aria-live="off">
        {recent.length === 0 && <li className="text-ink-2">{t.side.waiting}</li>}
        {recent.map((e) => {
          const d = v.bySeq.get(e[0]);
          const stopped = v.prevented.has(e[0]);
          return (
            <li key={e[0]} className="flex min-h-9 items-center gap-3">
              <span className="w-12 shrink-0 text-ink-2">{e[0]}</span>
              <span className={`truncate ${e[9] ? "font-semibold text-bad" : ""} ${stopped && !d ? "line-through" : ""}`}>
                {t.names.event[e[3]]}, {e[2]}
                {e[3] === "payout" ? `, ${money(e[8])}` : ""}
              </span>
              {(d || stopped) && <span className={`ml-auto shrink-0 font-semibold ${d?.action === "ALERT" ? "text-warn" : "text-brand"}`}>{d?.action === "BLOCK" ? t.side.block : d?.action === "ALERT" ? t.side.alert : t.side.stopped}</span>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
