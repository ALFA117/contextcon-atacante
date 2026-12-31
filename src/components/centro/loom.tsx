"use client";

import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from "react";
import type { Case } from "@/lib/live/session";
import { netOf, type WebNode } from "@/lib/live/web";
import { useCentro } from "./context";
import { hubOf, plain, span } from "./format";

const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 4)}…${s.slice(-3)}` : s);
const HALF = 20; // medio ancho de la columna de cuentas

/** Lo que importa ver de un caso: el aparato o la red que juntó a varias cuentas; si no hubo, la cuenta. */
const focusOf = (c: Case) => hubOf(c) ?? `user:${c.event.userId}`;
const PLATE = 13; // alto que ocupa el nombre de una cuenta

/** Las cuentas con nombre a la vista se separan lo justo para que no se encimen; las demás se quedan en su lugar. */
function spread(ys: [string, number][], h: number) {
  const out = ys.sort((a, b) => a[1] - b[1]).map(([id, y]) => ({ id, y }));
  for (let i = 1; i < out.length; i++) out[i].y = Math.max(out[i].y, out[i - 1].y + PLATE);
  let max = h - 8;
  for (let i = out.length - 1; i >= 0 && out[i].y > max; i--, max -= PLATE) out[i].y = max;
  return new Map(out.map((x) => [x.id, x.y]));
}
const plated = (n: WebNode, on: boolean) => on || n.state === "caught" || n.state === "alert" || n.state === "released";

/** El telar: redes a la izquierda, cuentas al centro, aparatos a la derecha. Cada punto conserva su lugar. */
export function Loom() {
  const { t, lang, snap, pick, look, reading } = useCentro();
  const box = useRef<HTMLDivElement>(null);
  const [{ w, h }, setSize] = useState({ w: 0, h: 0 });
  const [over, setOver] = useState<string | null>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: Math.round(e.contentRect.width), h: Math.round(e.contentRect.height) }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const { nodes, edges, hidden } = snap.web;
  const x = { net: Math.max(118, w * 0.2), user: w / 2, device: w - Math.max(104, w * 0.2) };
  const at = new Map(nodes.map((n) => [n.id, n]));
  const open = snap.cases.find((c) => c.seq === reading);
  // Una IP se busca como dato propio, pero en el telar vive dentro de su red.
  const chosen = pick?.startsWith("ip:") ? `subnet:${netOf(pick.slice(3))}` : pick;
  const active = [over, chosen, open && focusOf(open)].find((id) => id && at.has(id)) ?? null;
  const mine = active ? edges.filter((e) => e.user === active || e.hub === active) : [];
  const near = new Set(mine.flatMap((e) => [e.user, e.hub]));

  const row = (n: WebNode) => 10 + n.y * (h - 20);
  const moved = spread(nodes.filter((n) => n.kind === "user" && plated(n, near.has(n.id) || n.id === active)).map((n) => [n.id, row(n)]), h);
  const y = (n: WebNode) => moved.get(n.id) ?? row(n);
  const plates = [...moved.values()];
  // Una raya pegada a un nombre lo tacharía, y aquí tachado quiere decir que no pasó.
  const crossed = (n: WebNode) => n.kind === "user" && !moved.has(n.id) && plates.some((p) => Math.abs(p - row(n)) < 8);
  const chars = Math.max(10, Math.floor((w - x.device - 16) / 7.25));

  const nearest = (e: MouseEvent | PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    let best: string | null = null;
    let d = 26;
    for (const n of nodes) {
      const [cx, half] = n.kind === "net" ? [x.net - 45, 52] : n.kind === "device" ? [x.device + 40, 48] : [x.user, HALF];
      const far = Math.hypot(Math.max(0, Math.abs(e.clientX - r.left - cx) - half), e.clientY - r.top - y(n));
      if (far < d) [best, d] = [n.id, far];
    }
    return best;
  };
  const thread = (e: (typeof edges)[number]) => {
    const u = at.get(e.user)!;
    const k = at.get(e.hub)!;
    const [x1, x2] = k.kind === "net" ? [x.user - HALF, x.net + 7] : [x.user + HALF, x.device - 7];
    const mid = (x1 + x2) / 2;
    return `M${x1} ${y(u)}C${mid} ${y(u)} ${mid} ${y(k)} ${x2} ${y(k)}`;
  };
  const shown = edges.filter((e) => at.has(e.user) && at.has(e.hub));
  const off = (id: string) => !!active && !near.has(id) && id !== active;
  const hub = active && at.get(active)!.kind !== "user" ? at.get(active)! : null;
  const times = mine.flatMap((e) => (snap.events[e.seq] ? [Date.parse(snap.events[e.seq].ts)] : []));

  return (
    <div className="cc-loom flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-10 items-center justify-between gap-4 px-4">
        <h2>{t.web.title}</h2>
        {hidden > 0 && <span className="mini dim">{t.web.more(hidden)}</span>}
      </div>
      <div className="mini dim relative h-4" aria-hidden>
        <span className="absolute -translate-x-full" style={{ left: x.net + 6 }}>{t.web.cols.net}</span>
        <span className="absolute inset-x-0 text-center">{t.web.cols.user}</span>
        <span className="absolute" style={{ left: x.device - 6 }}>{w > 0 && t.web.cols.device}</span>
      </div>
      <div ref={box} className="cc-loom-box relative">
        {w > 0 && (
          <svg
            viewBox={`0 0 ${w} ${h}`}
            role="img"
            aria-label={t.web.aria(nodes.filter((n) => n.kind === "user").length, nodes.filter((n) => n.kind !== "user").length, nodes.filter((n) => n.kind === "user" && n.state === "caught").length, nodes.filter((n) => n.kind !== "user" && n.state === "caught").length)}
            className="absolute inset-0"
            onPointerMove={(e) => e.pointerType === "mouse" && setOver(nearest(e))}
            onPointerLeave={() => setOver(null)}
            onClick={(e) => look(nearest(e))}
          >
            {/* Primero los trazos del marcatextos y encima todos los hilos: así ninguno tapa a otro. */}
            {shown.map((e) => e.lit && <path key={e.id} pathLength={1} d={thread(e)} stroke="var(--brand-soft)" strokeWidth={7} opacity={active && !mine.includes(e) ? 0.25 : 1} />)}
            {shown.map((e) => {
              const strong = e.lit || mine.includes(e);
              return <path key={e.id} pathLength={1} d={thread(e)} stroke={e.lit ? "var(--thread, var(--ink))" : strong ? "var(--ink)" : "var(--line-strong)"} strokeWidth={strong ? 1.5 : 1} opacity={active && !mine.includes(e) ? 0.25 : 1} />;
            })}
            {nodes.map((n) => crossed(n) ? null : (
              <g key={n.id}>
                {n.kind === "user" ? <Account n={n} off={off(n.id)} x={x.user} y={y(n)} on={near.has(n.id) || n.id === active} /> : <Hub n={n} off={off(n.id)} chars={n.kind === "net" ? 14 : chars} x={x[n.kind]} y={y(n)} on={near.has(n.id) || n.id === active} />}
              </g>
            ))}
          </svg>
        )}
        {!edges.length && <p className="pointer-events-none absolute inset-x-0 top-[38%] mx-auto max-w-[38ch] bg-base px-3 py-2 text-center">{t.web.empty}</p>}
      </div>
      <p className="min-h-[53px] border-t border-line px-4 py-2">
        {active ? (
          <>
            <b className="font-mono text-[12px] font-semibold">{plain(active)}</b> {hub ? t.web.joins(mine.length, times.length > 1 ? span(lang, Math.max(...times) - Math.min(...times)) : null) : t.web.tied(mine.length)}
          </>
        ) : (
          <span className="mini dim">{t.web.key}</span>
        )}
      </p>
    </div>
  );
}

/** Lo que no viene al caso baja de peso, pero su nombre se sigue leyendo. */
function Account({ n, x, y, on, off }: { n: WebNode; off: boolean; x: number; y: number; on: boolean }) {
  const held = n.state === "caught" && !off;
  if (!plated(n, on)) return <line x1={x - 7} x2={x + 7} y1={y} y2={y} opacity={off ? 0.4 : 1} stroke={n.state === "quiet" ? "var(--dot)" : "var(--ink-2)"} strokeWidth={2} />;
  return (
    <>
      <rect x={x - HALF + 1} y={y - 6} width={HALF * 2 - 2} height={12} rx={2} fill={held ? "var(--ink)" : "var(--base)"} stroke={off ? (n.state === "caught" ? "var(--line-strong)" : "none") : n.state === "alert" ? "var(--warn)" : "none"} />
      <text x={x} y={y + 0.5} textAnchor="middle" style={{ fontSize: 11, fill: held ? "var(--paper)" : off ? "var(--ink-2)" : "var(--ink)" }}>{cut(plain(n.id), 6)}</text>
    </>
  );
}

function Hub({ n, x, y, on, off, chars }: { n: WebNode; off: boolean; chars: number; x: number; y: number; on: boolean }) {
  const left = n.kind === "net";
  const named = on || n.users > 1 || n.state === "caught" || n.state === "alert" || n.state === "released";
  return (
    <>
      <title>{plain(n.id)}</title>
      {/* La forma también dice el estado: lleno y con aro, bloqueado; hueco, liberado. */}
      {n.state === "caught" ? (
        <circle cx={x} cy={y} r={6.5} opacity={off ? 0.35 : 1} fill="var(--bad)" stroke="var(--ink)" strokeWidth={1.5} />
      ) : (
        <circle cx={x} cy={y} r={4} opacity={off ? 0.35 : 1} fill={n.state === "released" ? "var(--base)" : n.state === "alert" ? "var(--warn)" : "var(--ink-2)"} stroke="var(--ink-2)" />
      )}
      {named && (
        <text x={left ? x - 12 : x + 12} y={y + 0.5} textAnchor={left ? "end" : "start"} style={{ fill: off ? "var(--ink-2)" : "var(--ink)" }}>{cut(plain(n.id), chars)}</text>
      )}
    </>
  );
}
