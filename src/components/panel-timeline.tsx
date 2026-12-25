"use client";

import { useRef, useState } from "react";
import { type Dict } from "@/lib/i18n";
import { TiltBubble } from "./motion/tilt-bubble";
import { type PanelData } from "./panel-data";
import { when } from "./panel-state";
import { Digits } from "./ui";

export function Timeline({ data, cursor, onSeek, onDrag, t }: { data: PanelData; cursor: number; onSeek: (c: number) => void; onDrag: (on: boolean) => void; t: Dict }) {
  const n = data.events.length;
  const at = Math.max(cursor, 0);
  const pct = (seq: number) => `${(seq / (n - 1)) * 100}%`;
  const seekFrom = (clientX: number, el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    onSeek(Math.max(0, Math.min(n - 1, Math.round(((clientX - r.left) / r.width) * (n - 1)))));
  };
  // Con el dedo no se mueve al apoyarlo, porque puede ser el inicio de un desplazamiento de la página: solo al deslizar a lo
  // ancho o al soltar sin haberse movido (un toque). Si el navegador toma el gesto para bajar la página, manda pointercancel.
  const touch = useRef<{ x: number; y: number; on: boolean } | null>(null);
  const [held, setHeld] = useState(false);
  const stop = () => {
    touch.current = null;
    setHeld(false);
    onDrag(false);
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
      className="group/line relative h-16 cursor-pointer touch-pan-y"
      onPointerDown={(ev) => {
        if (ev.button !== 0) return; // el clic derecho abre el menú y podría no avisar cuando se suelta
        ev.currentTarget.setPointerCapture(ev.pointerId);
        onDrag(true);
        if (ev.pointerType === "touch") touch.current = { x: ev.clientX, y: ev.clientY, on: false };
        else {
          setHeld(true);
          seekFrom(ev.clientX, ev.currentTarget);
        }
      }}
      onPointerMove={(ev) => {
        if (!ev.buttons) return;
        const f = touch.current;
        if (f && !f.on) {
          const [dx, dy] = [Math.abs(ev.clientX - f.x), Math.abs(ev.clientY - f.y)];
          if (dx < 8 || dx <= dy) return;
          f.on = true;
          setHeld(true);
        }
        seekFrom(ev.clientX, ev.currentTarget);
      }}
      onPointerUp={(ev) => {
        const f = touch.current;
        if (f && !f.on && Math.hypot(ev.clientX - f.x, ev.clientY - f.y) < 8) seekFrom(ev.clientX, ev.currentTarget);
        stop();
      }}
      onPointerCancel={stop}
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
      <span aria-hidden className={`absolute top-1/2 size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-ink bg-paper transition-[scale] duration-300 ease-(--spring) ${held ? "scale-120" : ""}`} style={{ left: pct(at) }} />
      <TiltBubble at={at / (n - 1)} dragging={held}>
        <Digits>{cursor < 0 ? t.player.notStarted : when(data.events[at], t.locale)}</Digits>
      </TiltBubble>
    </div>
  );
}
