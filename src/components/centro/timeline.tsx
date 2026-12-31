"use client";

import { useMemo } from "react";
import { WINDOW_MS } from "@/lib/agents/constants";
import { useCentro } from "./context";
import { clock, dayName } from "./format";

const BINS = 112;

/**
 * Toda la corrida en una tira: el alto es cuántos eventos hubo y cada marca de arriba es un caso. La banda detrás del cursor
 * son las 2 horas que recuerda un agente sin memoria compartida; al abrir un caso, el lima marca de cuándo salieron sus puntos.
 */
export function Timeline() {
  const { t, lang, snap, store, reading } = useCentro();
  const { events } = snap;
  const from = Date.parse(events[0].ts);
  const to = Math.max(Date.parse(events[events.length - 1].ts), from + 60_000);
  const size = (to - from) / BINS;
  const at = (ts: string | number) => ((typeof ts === "number" ? ts : Date.parse(ts)) - from) / size;
  const bars = useMemo(() => {
    const n = new Array<number>(BINS).fill(0);
    for (const e of events) n[Math.min(BINS - 1, Math.floor((Date.parse(e.ts) - from) / size))]++;
    const max = Math.max(...n);
    return n.map((v) => (v ? Math.max(0.08, v / max) : 0));
  }, [events, from, size]);
  const days = useMemo(() => {
    const out: { at: number; label: string }[] = [];
    let last = "";
    for (let i = 0; i < BINS; i++) {
      const label = dayName(lang, from + i * size);
      if (label !== last && i < BINS - 8) out.push({ at: i / BINS, label });
      last = label;
    }
    return out.length > 9 ? out.filter((_, i) => i % Math.ceil(out.length / 7) === 0) : out;
  }, [from, size, lang]);

  const now = snap.now ? Date.parse(snap.now.event.ts) : from;
  const x = at(now);
  const bin = Math.min(BINS, Math.ceil(x));
  const band = Math.min(x, WINDOW_MS / size);
  const open = snap.cases.find((c) => c.seq === reading);
  const sources = open ? [...new Set(open.decision.reasons.map((r) => r.fromSeq))].filter((s) => s !== open.seq && events[s]) : [];
  return (
    <div className="relative h-14 min-w-0 flex-1 rounded-[3px] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand">
      <svg viewBox={`0 0 ${BINS} 28`} preserveAspectRatio="none" aria-hidden className="absolute inset-x-0 top-4 h-6 w-full overflow-visible">
        {snap.pos > 0 && <rect x={x - band} width={band} y={-1} height={30} fill="var(--dot)" opacity={0.75} />}
        {sources.map((s) => <rect key={s} x={at(events[s].ts) - 0.6} width={1.2} y={-1} height={30} fill="var(--brand-soft)" />)}
        {bars.map((v, i) => (
          <rect key={i} x={i + 0.14} width={0.72} y={28 - v * 20} height={v * 20} fill={i < x ? "var(--ink-2)" : "var(--dot)"} />
        ))}
        {snap.cases.map((c) => (
          <rect key={c.seq} x={at(c.event.ts) - 0.2} width={c.seq === reading ? 0.7 : 0.4} y={-1} height={c.seq === reading ? 30 : 7} fill={c.decision.action === "BLOCK" ? "var(--ink)" : "var(--warn)"} />
        ))}
        {snap.pos > 0 && <rect x={x} width={0.35} y={-3} height={33} fill="var(--ink)" />}
      </svg>
      {snap.pos > 0 && (
        <span aria-hidden className="mini dim absolute -top-0.5 whitespace-nowrap" style={{ left: `${(x / BINS) * 100}%`, transform: `translateX(-${(x / BINS) * 100}%)` }}>
          <span className="max-[479px]:hidden">{t.time.window}</span><span className="min-[480px]:hidden">{t.time.windowShort}</span>
        </span>
      )}
      {days.map((d) => (
        <span key={d.at} aria-hidden className="mini dim absolute bottom-0 whitespace-nowrap" style={{ left: `${d.at * 100}%` }}>{d.label}</span>
      ))}
      <input
        type="range"
        min={0}
        max={BINS}
        value={bin}
        disabled={snap.status === "ended"}
        aria-label={t.time.label}
        aria-valuetext={clock(lang, now)}
        title={t.time.label}
        onChange={(e) => {
          const v = Number(e.target.value);
          // Hasta el extremo es hasta el final: el último evento cae justo en esa hora.
          if (v > bin || v === BINS) void store.goTo(v === BINS ? Infinity : from + v * size);
        }}
        className="cc-range absolute inset-0 size-full cursor-pointer outline-none"
      />
    </div>
  );
}
