"use client";

import { type Dict } from "@/lib/i18n";
import { type PanelData } from "./panel-data";

export function Timeline({ data, cursor, onSeek, t }: { data: PanelData; cursor: number; onSeek: (c: number) => void; t: Dict }) {
  const n = data.events.length;
  const pct = (seq: number) => `${(seq / (n - 1)) * 100}%`;
  const seekFrom = (clientX: number, el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    onSeek(Math.max(0, Math.min(n - 1, Math.round(((clientX - r.left) / r.width) * (n - 1)))));
  };
  return (
    <div className="flex flex-col gap-2">
      <div
        role="slider"
        tabIndex={0}
        aria-label={t.player.timeline}
        aria-valuemin={0}
        aria-valuemax={n - 1}
        aria-valuenow={Math.max(cursor, 0)}
        aria-valuetext={t.player.eventOf(Math.max(cursor, 0), n - 1)}
        className="brut-sm relative h-16 cursor-pointer touch-none overflow-hidden bg-paper"
        onPointerDown={(ev) => {
          ev.currentTarget.setPointerCapture(ev.pointerId);
          seekFrom(ev.clientX, ev.currentTarget);
        }}
        onPointerMove={(ev) => {
          if (ev.buttons) seekFrom(ev.clientX, ev.currentTarget);
        }}
        onKeyDown={(ev) => {
          const step = ev.shiftKey ? 100 : 10;
          if (ev.key === "ArrowRight") onSeek(Math.min(n - 1, Math.max(cursor, 0) + step));
          else if (ev.key === "ArrowLeft") onSeek(Math.max(0, cursor - step));
          else return;
          ev.preventDefault();
        }}
      >
        <div className="absolute inset-y-0 left-0 w-full origin-left bg-paper-2" style={{ transform: `scaleX(${Math.max(cursor, 0) / (n - 1)})` }} />
        {data.attacks.map((a) => (
          <div key={a.id} className="absolute top-1/2 h-2 -translate-y-1/2 border-y-[1.5px] border-ink bg-bad" style={{ left: pct(a.firstSeq), width: pct((a.damageSeq ?? a.firstSeq) - a.firstSeq), minWidth: 5 }} />
        ))}
        {data.shared.decisions
          .filter((d) => d.action === "BLOCK")
          .map((d) => (
            <div key={d.seq} className="absolute top-1.5 h-4 w-1 -translate-x-1/2 border-[1.5px] border-ink bg-ok" style={{ left: pct(d.seq) }} />
          ))}
        {data.attacks.map((a) =>
          a.damageSeq !== null ? <div key={`d-${a.id}`} className="absolute bottom-2 size-2.5 -translate-x-1/2 rotate-45 border-[1.5px] border-ink bg-bad" style={{ left: pct(a.damageSeq) }} /> : null,
        )}
        <div className="absolute inset-y-0 w-1 -translate-x-1/2 bg-ink" style={{ left: pct(Math.max(cursor, 0)) }} />
      </div>
      <ul className="flex flex-wrap gap-x-5 gap-y-1 text-[14px]">
        <li className="flex items-center gap-1.5">
          <span className="inline-block h-2 w-4 border-y-[1.5px] border-ink bg-bad" aria-hidden /> {t.player.legendAttack}
        </li>
        <li className="flex items-center gap-1.5">
          <span className="inline-block size-2.5 rotate-45 border-[1.5px] border-ink bg-bad" aria-hidden /> {t.player.legendPayout}
        </li>
        <li className="flex items-center gap-1.5">
          <span className="inline-block h-3.5 w-1.5 border-[1.5px] border-ink bg-ok" aria-hidden /> {t.player.legendBlock}
        </li>
      </ul>
    </div>
  );
}
