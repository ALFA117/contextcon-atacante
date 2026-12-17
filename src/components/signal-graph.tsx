"use client";

import { useMemo } from "react";
import type { PanelData, PanelDecision } from "./panel-data";
import { DICT, type Dict } from "@/lib/i18n";

type Col = "subnet" | "ip" | "device" | "user";
const COLS: { key: Col; x: number }[] = [
  { key: "subnet", x: 150 },
  { key: "ip", x: 365 },
  { key: "device", x: 560 },
  { key: "user", x: 735 },
];
const W = 800;
const H = 560;
const TOP = 46;
const MAX_PER_COL = 18;

interface Node {
  id: string;
  col: Col;
  label: string;
  order: number;
  flagged: boolean; // apareció en un bloqueo
}
interface Edge {
  a: string;
  b: string;
  memory: boolean; // la conexión viene de recordar señales de otros eventos
}

const shortLabel = (id: string) => {
  const [kind, v] = [id.slice(0, id.indexOf(":")), id.slice(id.indexOf(":") + 1)];
  if (kind === "ip") return v;
  if (kind === "subnet") return `${v}.*`;
  return v;
};

export function SignalGraph({
  t = DICT.es.graph,
  data,
  decisions,
  cursor,
  focus,
}: {
  t?: Dict["graph"];
  data: PanelData;
  decisions: PanelDecision[];
  cursor: number;
  focus: number | null;
}) {
  const graph = useMemo(() => {
    const nodes = new Map<string, Node>();
    const edges = new Map<string, Edge>();
    let order = 0;
    const node = (id: string, flagged: boolean) => {
      const col = id.slice(0, id.indexOf(":")) as Col;
      const n = nodes.get(id);
      if (n) {
        n.flagged ||= flagged;
        return;
      }
      nodes.set(id, { id, col, label: shortLabel(id), order: order++, flagged });
    };
    const edge = (a: string, b: string, memory: boolean) => {
      const k = [a, b].sort().join("|");
      const prev = edges.get(k);
      if (!prev) edges.set(k, { a, b, memory });
      else prev.memory &&= memory;
    };

    for (const d of decisions) {
      if (d.seq > cursor) continue;
      const e = data.events[d.seq];
      const subnet = `subnet:${e[6].split(".").slice(0, 3).join(".")}`;
      const ip = `ip:${e[6]}`;
      const device = `device:${e[7]}`;
      const user = `user:${e[2]}`;
      const block = d.action === "BLOCK";
      [subnet, ip, device, user].forEach((id) => node(id, block));
      edge(subnet, ip, false);
      edge(ip, user, false);
      edge(device, user, false);

      // Lo que solo existe recordando: las otras cuentas donde apareció el aparato o falló la subred.
      if (d.reasons.some((r) => r.kind === "device_farm")) {
        for (const [seq, kind, , , ents] of data.shared.signals) {
          if (seq > d.seq || kind !== "new_device" || !ents.includes(device)) continue;
          const u = ents.find((x) => x.startsWith("user:"));
          if (u) {
            node(u, false);
            edge(device, u, true);
          }
        }
      }
      if (d.reasons.some((r) => r.kind === "slow_campaign")) {
        for (const [seq, kind, , , ents] of data.shared.signals) {
          if (seq > d.seq || kind !== "foreign_fail" || !ents.includes(subnet)) continue;
          const u = ents.find((x) => x.startsWith("user:"));
          if (u) {
            node(u, false);
            edge(subnet, u, true);
          }
        }
      }
    }

    // Posiciones por columna, en orden de aparición.
    const pos = new Map<string, { x: number; y: number; hidden: boolean }>();
    for (const c of COLS) {
      const inCol = [...nodes.values()].filter((n) => n.col === c.key).sort((a, b) => a.order - b.order);
      const shown = inCol.slice(-MAX_PER_COL);
      const gap = Math.min(34, (H - TOP - 50) / Math.max(shown.length, 1));
      inCol.forEach((n) => pos.set(n.id, { x: c.x, y: 0, hidden: true }));
      shown.forEach((n, i) => pos.set(n.id, { x: c.x, y: TOP + 12 + i * gap, hidden: false }));
    }
    return { nodes: [...nodes.values()], edges: [...edges.values()], pos };
  }, [data, decisions, cursor]);

  const focusIds = useMemo(() => {
    if (focus === null) return new Set<string>();
    const e = data.events[focus];
    return new Set([`subnet:${e[6].split(".").slice(0, 3).join(".")}`, `ip:${e[6]}`, `device:${e[7]}`, `user:${e[2]}`]);
  }, [data, focus]);

  if (graph.nodes.length === 0) {
    return <div className="flex h-[300px] items-center justify-center">{t.empty}</div>;
  }

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={t.aria}>
      {COLS.map((c) => (
        <text key={c.key} x={c.x} y={22} textAnchor="middle" className="fill-paper text-[15px] font-bold">
          {t.cols[c.key]}
        </text>
      ))}
      {graph.edges.map((ed) => {
        const a = graph.pos.get(ed.a)!;
        const b = graph.pos.get(ed.b)!;
        if (a.hidden || b.hidden) return null;
        const hot = focusIds.has(ed.a) && focusIds.has(ed.b);
        const mx = (a.x + b.x) / 2;
        return (
          <path
            key={`${ed.a}|${ed.b}`}
            d={`M${a.x},${a.y} C${mx},${a.y} ${mx},${b.y} ${b.x},${b.y}`}
            fill="none"
            strokeWidth={hot ? 5 : ed.memory ? 2 : 1.3}
            className={hot ? "stroke-action" : ed.memory ? "stroke-ok" : "stroke-paper/30"}
          />
        );
      })}
      {graph.nodes.map((n) => {
        const p = graph.pos.get(n.id)!;
        if (p.hidden) return null;
        const hot = focusIds.has(n.id);
        const right = n.col === "user";
        return (
          <g key={n.id} transform={`translate(${p.x},${p.y})`}>
            <circle r={hot ? 8.5 : 6} stroke="var(--ink)" strokeWidth={2} className={hot ? "fill-action" : n.flagged ? "fill-bad" : "fill-paper"} />
            <text
              x={right ? 13 : -13}
              y={4.5}
              stroke="var(--ink)"
              strokeWidth={5}
              paintOrder="stroke"
              textAnchor={right ? "start" : "end"}
              className={`font-mono text-[13px] ${hot ? "fill-action font-bold" : "fill-paper"}`}
            >
              {n.label}
            </text>
          </g>
        );
      })}
      <g transform={`translate(20,${H - 8})`} className="text-[14px]">
        <line x1={0} x2={26} y1={-5} y2={-5} strokeWidth={5} className="stroke-action" />
        <text x={34} className="fill-paper">{t.selected}</text>
        <line x1={200} x2={226} y1={-5} y2={-5} strokeWidth={2.5} className="stroke-ok" />
        <text x={234} className="fill-paper">{t.remembered}</text>
        <circle cx={590} r={6} cy={-5} className="fill-bad" />
        <text x={602} className="fill-paper">{t.inBlock}</text>
      </g>
    </svg>
  );
}
