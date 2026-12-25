import { preventions, type Prevention } from "./decision-data";
import type { Ev, PanelData, PanelDecision, PanelRun } from "./panel-data";

export const SW = 2; // grosor de trazo de los íconos

/** Día y hora de un evento, en la hora de la Ciudad de México: «miércoles 2:20 p. m.» (igual que en «Cómo funciona»). */
export const when = (e: Ev, locale: string) => new Date(e[1]).toLocaleString(locale, { weekday: "long", hour: "numeric", minute: "2-digit", timeZone: "America/Mexico_City" });

export function seqFromHash(d: PanelData): number | null {
  const m = /^#evento-(\d+)$/.exec(typeof location === "undefined" ? "" : location.hash);
  // Un evento que no existe no abre ninguno: la página carga normal, en vez de mostrar otro como si fuera el pedido.
  return m && Number(m[1]) < d.events.length ? Number(m[1]) : null;
}

/** ¿El archivo descargado es una corrida? Con otra forma, la página fallaría entera al pintarla; así se muestra el aviso de error. */
export function isPanelData(d: unknown): d is PanelData {
  const x = d as Partial<PanelData> | null;
  const run = (r?: PanelRun) => Array.isArray(r?.decisions) && Array.isArray(r?.prevented);
  return !!x && Array.isArray(x.events) && x.events.length > 0 && Array.isArray(x.attacks) && !!x.source && run(x.shared) && run(x.isolated);
}

export interface RunView {
  prevented: Set<number>;
  bySeq: Map<number, PanelDecision>;
  /** Qué bloqueo impidió cada evento que no ocurrió (lo deduce decision-data.ts igual que pipeline.ts). */
  by: Map<number, Prevention>;
  run: PanelRun;
}

export function view(data: PanelData, run: PanelRun): RunView {
  return { prevented: new Set(run.prevented), bySeq: new Map(run.decisions.map((d) => [d.seq, d])), by: preventions(data, run), run };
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
