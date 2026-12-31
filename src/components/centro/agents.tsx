"use client";

import { Digits } from "../ui";
import { useCentro } from "./context";
import { clock } from "./format";

/** Los cuatro agentes en una franja: cuánto lleva cada uno y lo último que vio o decidió. */
export function Agents() {
  const { t, lang, snap, view } = useCentro();
  const decided = snap.cases[0];
  return (
    <ul className="cc-agents" aria-label={t.agents.title} data-hide={view !== "web" || undefined}>
      {snap.agents.map((a) => {
        const chief = a.name === "investigador";
        const said = chief ? decided && t.agents.verdict(decided.decision.score, decided.decision.action as "ALERT" | "BLOCK") : a.last && t.signal[a.last.kind];
        const ts = chief ? decided?.event.ts : a.last?.ts;
        return (
          <li key={a.name} data-active={a.active || undefined}>
            <b className="font-semibold">{t.agents.names[a.name]}</b>
            <span className="mini dim text-right">{a.wrote ? (chief ? t.agents.decided(a.wrote) : t.agents.wrote(a.wrote)) : t.agents.quiet}</span>
            <span className={`mini col-span-2 xl:truncate ${said ? "" : "dim"}`} title={said || undefined}>
              {said && ts ? <><Digits>{clock(lang, ts)}</Digits> {said}</> : t.agents.does[a.name]}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
