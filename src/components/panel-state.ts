import type { Ev, PanelData, PanelDecision, PanelRun } from "./panel-data";

export const SW = 2.5; // grosor de trazo de los íconos, a juego con los bordes

export function seqFromHash(d: PanelData): number | null {
  const m = /^#evento-(\d+)$/.exec(typeof location === "undefined" ? "" : location.hash);
  return m ? Math.min(d.events.length - 1, Number(m[1])) : null;
}

export interface RunView {
  prevented: Set<number>;
  bySeq: Map<number, PanelDecision>;
  run: PanelRun;
}

export function view(run: PanelRun): RunView {
  return { prevented: new Set(run.prevented), bySeq: new Map(run.decisions.map((d) => [d.seq, d])), run };
}

export function stateAt(events: Ev[], v: RunView, cursor: number) {
  let stolen = 0;
  let blocks = 0;
  let alerts = 0;
  for (let i = 0; i <= cursor && i < events.length; i++) {
    const e = events[i];
    if (e[3] === "payout" && e[9] && !v.prevented.has(e[0])) stolen += e[8];
    const d = v.bySeq.get(e[0]);
    if (d?.action === "BLOCK") blocks++;
    if (d?.action === "ALERT") alerts++;
  }
  return { stolen, blocks, alerts };
}
