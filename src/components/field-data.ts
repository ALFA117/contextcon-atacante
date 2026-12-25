import { WINDOW_MS } from "@/lib/agents/constants";
import type { Ev, PanelData } from "./panel-data";

export type ThreadKind = "slow_campaign" | "device_farm";
/** x va de 0 a 10,000 sobre las 72 h; row es la cuenta; kind 1 = evento del atacante. */
export interface FieldData {
  rows: number;
  window: number;
  points: [x: number, row: number, kind: 0 | 1][];
  /** Cuentas (row) de las que se retiró dinero con los agentes solos. */
  robbed: number[];
  threads: { kind: ThreadKind; seq: number; block: [number, number]; path: [number, number][] }[];
}

/** Compacta la corrida para dibujarla en la portada. Los hilos salen de las señales en memoria, no de la respuesta correcta. */
export function fieldData(d: PanelData): FieldData {
  const t0 = Date.parse(d.events[0][1]);
  const span = Date.parse(d.events[d.events.length - 1][1]) - t0;
  const users = [...new Set(d.events.map((e) => e[2]))].sort();
  const at = (e: Ev): [number, number] => [Math.round(((Date.parse(e[1]) - t0) / span) * 10000), users.indexOf(e[2])];
  const link = { slow_campaign: "foreign_fail", device_farm: "new_device" } as const;
  const threads: FieldData["threads"] = [];
  for (const kind of ["slow_campaign", "device_farm"] as const) {
    const hits = d.shared.decisions.filter((x) => x.action === "BLOCK" && x.reasons.some((r) => r.kind === kind));
    if (!hits.length) continue;
    const e = d.events[hits[0].seq];
    const entity = kind === "slow_campaign" ? `subnet:${e[6].split(".").slice(0, 3).join(".")}` : `device:${e[7]}`;
    const seqs = [...new Set(d.shared.signals.filter((s) => s[1] === link[kind] && s[4].includes(entity)).map((s) => s[0]))];
    threads.push({ kind, seq: hits[0].seq, block: at(e), path: seqs.map((s) => at(d.events[s])) });
  }
  // La misma cuenta que suma lo robado en el panel: retiros del atacante que los agentes solos no previnieron.
  const prevented = new Set(d.isolated.prevented);
  const robbed = [...new Set(d.events.filter((e) => e[3] === "payout" && e[9] && !prevented.has(e[0])).map((e) => users.indexOf(e[2])))];
  return { robbed, rows: users.length, window: Math.round((WINDOW_MS / span) * 10000), points: d.events.map((e) => [...at(e), e[9] ? 1 : 0]), threads };
}
