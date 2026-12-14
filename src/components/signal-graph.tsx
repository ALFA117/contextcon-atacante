"use client";

import { useMemo } from "react";
import type { PanelData, PanelDecision } from "./panel-data";

type Col = "subnet" | "ip" | "device" | "user";
const COLS: { key: Col; label: string; x: number }[] = [
  { key: "subnet", label: "Subred", x: 105 },
  { key: "ip", label: "IP", x: 265 },
  { key: "device", label: "Aparato", x: 425 },
  { key: "user", label: "Cuenta", x: 570 },
];
const W = 640;
const H = 400;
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
  data,
  decisions,
  cursor,
  focus,
}: {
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
      const gap = Math.min(30, (H - TOP - 16) / Math.max(shown.length, 1));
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
    return <div className="flex h-[300px] items-center justify-center text-sm text-zinc-600">Todavía no hay nada que conectar.</div>;
  }

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Grafo de señales en la memoria compartida">
      {COLS.map((c) => (
        <text key={c.key} x={c.x} y={22} textAnchor="middle" className="fill-zinc-500 font-mono text-[11px] uppercase tracking-widest">
          {c.label}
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
            strokeWidth={hot ? 2 : 1}
            strokeDasharray={ed.memory ? "4 3" : undefined}
            className={hot ? "stroke-emerald-300" : ed.memory ? "stroke-emerald-500/50" : "stroke-zinc-700"}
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
            <circle r={hot ? 6 : 4.5} className={hot ? "fill-emerald-300" : n.flagged ? "fill-rose-400" : "fill-zinc-500"} />
            <text
              x={right ? 9 : -9}
              y={3.5}
              textAnchor={right ? "start" : "end"}
              className={`font-mono text-[10px] ${hot ? "fill-emerald-200" : "fill-zinc-400"}`}
            >
              {n.label}
            </text>
          </g>
        );
      })}
      <g transform={`translate(12,${H - 8})`} className="font-mono text-[10px]">
        <circle r={4} cy={-3} className="fill-rose-400" />
        <text x={8} className="fill-zinc-500">en un bloqueo</text>
        <line x1={100} x2={124} y1={-3} y2={-3} strokeDasharray="4 3" className="stroke-emerald-500/70" />
        <text x={130} className="fill-zinc-500">conexión que solo existe recordando (Meko)</text>
      </g>
    </svg>
  );
}
