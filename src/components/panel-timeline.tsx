"use client";

import { type Dict } from "@/lib/i18n";
import { type PanelData } from "./panel-data";
import { when } from "./panel-state";

export function Timeline({ data, cursor, onSeek, t }: { data: PanelData; cursor: number; onSeek: (c: number) => void; t: Dict }) {
  const n = data.events.length;
  const at = Math.max(cursor, 0);
  const pct = (seq: number) => `${(seq / (n - 1)) * 100}%`;
  const seekFrom = (clientX: number, el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    onSeek(Math.max(0, Math.min(n - 1, Math.round(((clientX - r.left) / r.width) * (n - 1)))));
  };
  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label={t.player.timeline}
      aria-valuemin={0}
      aria-valuemax={n - 1}
      aria-valuenow={at}
      aria-valuetext={cursor < 0 ? t.player.notStarted : t.player.eventAria(at, when(data.events[at], t.locale))}
      className="relative h-16 cursor-pointer touch-none"
      onPointerDown={(ev) => {
        ev.currentTarget.setPointerCapture(ev.pointerId);
        seekFrom(ev.clientX, ev.currentTarget);
      }}
      onPointerMove={(ev) => {
        if (ev.buttons) seekFrom(ev.clientX, ev.currentTarget);
      }}
      onKeyDown={(ev) => {
        const step = ev.shiftKey ? 100 : 10;
        // Teclas estándar de un control deslizante: flechas, Re Pág / Av Pág (saltos grandes), Inicio y Fin.
        const to: Record<string, number> = { ArrowRight: at + step, ArrowUp: at + step, ArrowLeft: cursor - step, ArrowDown: cursor - step, PageUp: at + 100, PageDown: cursor - 100, Home: 0, End: n - 1 };
        if (!(ev.key in to)) return;
        onSeek(Math.max(0, Math.min(n - 1, to[ev.key])));
        ev.preventDefault();
      }}
    >
      <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 overflow-hidden rounded-full bg-line">
        <div className="h-full w-full origin-left bg-ink" style={{ transform: `scaleX(${at / (n - 1)})` }} />
      </div>
      {data.shared.decisions
        .filter((d) => d.action === "BLOCK")
        .map((d) => (
          <span key={d.seq} aria-hidden className="absolute top-2 h-3.5 w-[3px] -translate-x-1/2 rounded-full bg-brand" style={{ left: pct(d.seq) }} />
        ))}
      {data.attacks.map((a) => (a.damageSeq !== null ? <span key={a.id} aria-hidden className="absolute bottom-2 size-2.5 -translate-x-1/2 rounded-full bg-bad" style={{ left: pct(a.damageSeq) }} /> : null))}
      <span aria-hidden className="absolute top-1/2 size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-ink bg-paper" style={{ left: pct(at) }} />
    </div>
  );
}
