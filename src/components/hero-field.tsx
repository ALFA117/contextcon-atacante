"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import { EyeOff, Waypoints } from "lucide-react";
import { DICT, money, type Lang } from "@/lib/i18n";
import type { FieldData } from "./field-data";
import { arrowRadio } from "./ui";

const SWEEP_MS = 7000; // lo que tarda la luz en recorrer las 72 horas
const THREAD_MS = 1500;
const INK = "#111111";
const PAPER = "#fffdf5";
const PINK = "#ff5da2";

/* Portada: los eventos reales de la corrida. A oscuras, un agente solo ilumina sus últimas 2 horas;
   con la memoria compartida se prende la luz y aparecen los hilos que unen eventos lejanos. */
export function HeroField({ lang, field, stats }: { lang: Lang; field: FieldData; stats: { events: number; attacks: number; isoStolen: number; shaStolen: number; isoInTime: number; shaInTime: number } }) {
  const t = DICT[lang].hero;
  const reduced = useReducedMotion();
  const [lit, setLit] = useState(false);
  const touched = useRef(false);
  const pointer = useRef<number | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = canvas.current;
    const ctx = cv?.getContext("2d");
    if (!cv || !ctx) return;
    let raf = 0;
    let visible = true;
    let w = 0;
    let h = 0;
    const start = performance.now();

    const draw = (now: number) => {
      const el = now - start;
      const padX = Math.max(16, (w - 1320) / 2 + 24);
      const x = (v: number) => padX + (v / 10000) * (w - padX * 2);
      const rowH = (h - 44) / field.rows;
      const y = (row: number) => 30 + (row + 0.5) * rowH;
      const r = Math.max(1.3, Math.min(3.4, rowH * 0.4));
      const diamond = (cx: number, cy: number, s: number) => {
        ctx.beginPath();
        ctx.moveTo(cx, cy - s);
        ctx.lineTo(cx + s, cy);
        ctx.lineTo(cx, cy + s);
        ctx.lineTo(cx - s, cy);
        ctx.closePath();
      };
      ctx.clearRect(0, 0, w, h);

      if (!lit) {
        const auto = ((el % (SWEEP_MS + 600)) / SWEEP_MS) * (10000 + field.window);
        const head = pointer.current !== null ? ((pointer.current - padX) / (w - padX * 2)) * 10000 + field.window / 2 : auto;
        const a = x(Math.max(0, head - field.window));
        const b = x(Math.min(10000, head));
        ctx.fillStyle = PAPER;
        ctx.globalAlpha = 0.15;
        for (const [px, row] of field.points) ctx.fillRect(x(px) - r * 0.7, y(row) - r * 0.7, r * 1.4, r * 1.4);
        if (b > a) {
          ctx.globalAlpha = 1;
          ctx.fillStyle = PAPER;
          ctx.fillRect(a, 24, Math.max(b - a, 6), h - 24);
          ctx.font = `700 13px ${getComputedStyle(cv).fontFamily}`;
          const tw = ctx.measureText(t.beam).width;
          ctx.fillText(t.beam, Math.min(Math.max((a + b) / 2 - tw / 2, 8), w - tw - 8), 16);
          for (const [px, row, kind] of field.points) {
            if (px < head - field.window || px > head) continue;
            if (kind) {
              ctx.fillStyle = PINK;
              diamond(x(px), y(row), r * 2.4);
              ctx.fill();
              ctx.strokeStyle = INK;
              ctx.lineWidth = 1.5;
              ctx.stroke();
            } else {
              ctx.fillStyle = INK;
              ctx.beginPath();
              ctx.arc(x(px), y(row), r, 0, 7);
              ctx.fill();
            }
          }
        }
        ctx.globalAlpha = 1;
        return true;
      }

      const k = reduced ? 1 : Math.min(1, el / THREAD_MS);
      const p = 1 - Math.pow(1 - k, 3);
      ctx.fillStyle = INK;
      ctx.globalAlpha = 0.34;
      ctx.beginPath();
      for (const [px, row] of field.points) {
        ctx.moveTo(x(px) + r, y(row));
        ctx.arc(x(px), y(row), r, 0, 7);
      }
      ctx.fill();
      ctx.globalAlpha = 1;
      // Hilos: señales que otros agentes guardaron horas antes y que la memoria une en un bloqueo.
      ctx.strokeStyle = INK;
      ctx.lineWidth = w < 700 ? 1.6 : 2.4;
      ctx.lineJoin = "round";
      for (const th of field.threads) {
        const limit = p * 10000;
        ctx.beginPath();
        th.path.forEach(([px, row], i) => {
          if (i === 0) return ctx.moveTo(x(px), y(row));
          const [qx, qrow] = th.path[i - 1];
          if (qx > limit) return;
          const f = px <= limit || px === qx ? 1 : (limit - qx) / (px - qx);
          ctx.lineTo(x(qx + (px - qx) * f), y(qrow) + (y(row) - y(qrow)) * f);
        });
        ctx.stroke();
      }
      for (const [px, row, kind] of field.points) {
        if (!kind || px > p * 10000) continue;
        ctx.fillStyle = PINK;
        diamond(x(px), y(row), Math.max(r * 1.9, 4));
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      // Etiqueta en el punto donde cada hilo termina en un bloqueo.
      ctx.font = `700 ${w < 700 ? 12 : 14}px ${getComputedStyle(cv).fontFamily}`;
      for (const th of field.threads) {
        const [bx, brow] = th.block;
        if (bx > p * 10000) continue;
        const text = w < 700 ? `#${th.seq}` : `${t.thread[th.kind]} #${th.seq}`;
        const tw = ctx.measureText(text).width + 18;
        const cx = Math.min(Math.max(x(bx) + 10, 8), w - tw - 8);
        const cy = Math.min(Math.max(y(brow) - 13, 26), h - 30);
        ctx.fillStyle = INK;
        ctx.fillRect(cx, cy, tw, 26);
        ctx.fillStyle = PAPER;
        ctx.fillText(text, cx + 9, cy + 18);
      }
      return k < 1;
    };

    const loop = (now: number) => {
      raf = 0;
      if (draw(now) && visible && !document.hidden) raf = requestAnimationFrame(loop);
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(loop);
    };
    const size = () => {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      w = cv.clientWidth;
      h = cv.clientHeight;
      cv.width = w * dpr;
      cv.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      kick();
    };
    const ro = new ResizeObserver(size);
    ro.observe(cv);
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) kick();
    });
    io.observe(cv);
    document.addEventListener("visibilitychange", kick);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", kick);
    };
  }, [lit, field, reduced, t]);

  // La primera pasada a oscuras termina prendiendo la luz; si la persona ya tocó algo, no se le quita el control.
  useEffect(() => {
    const id = setTimeout(() => !touched.current && setLit(true), reduced ? 0 : SWEEP_MS);
    return () => clearTimeout(id);
  }, [reduced]);

  const pick = (v: boolean) => {
    touched.current = true;
    pointer.current = null;
    setLit(v);
  };

  return (
    <section id="inicio" className={`hero ${lit ? "bg-ok text-ink" : "bg-ink text-paper"}`}>
      <div className="wrap grid gap-x-10 gap-y-5 pt-7 sm:pt-9 lg:grid-cols-[1fr_auto] lg:items-end">
        <div>
          <h1 className="t-display text-[clamp(2.5rem,6.6vw,6.2rem)]">
            {t.h1a}
            <br />
            {t.h1b}
          </h1>
          <p className="mt-4 max-w-[52ch] text-lg sm:text-xl">{t.lead(stats.events.toLocaleString("en-US"), stats.attacks)}</p>
        </div>
        <div className="lg:text-right" aria-live="polite">
          <p className={`t-display t-money ${lit ? "" : "text-bad"}`}>{money(lit ? stats.shaStolen : stats.isoStolen)}</p>
          <p className="mt-1 text-lg font-bold sm:text-xl">{lit ? t.shaLine(stats.shaInTime, stats.attacks) : t.isoLine(stats.isoInTime, stats.attacks)}</p>
        </div>
      </div>

      <div className="wrap mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
        <div role="radiogroup" onKeyDown={arrowRadio} aria-label={t.switch} className="grid w-full grid-cols-2 overflow-hidden rounded-md border-[3px] border-ink bg-paper text-ink sm:w-auto" data-on-dark={!lit}>
          {[false, true].map((v) => (
            <button
              key={String(v)}
              role="radio"
              aria-checked={lit === v}
              tabIndex={lit === v ? 0 : -1}
              onClick={() => pick(v)}
              className={`flex min-h-14 cursor-pointer items-center justify-center gap-2 px-3 font-bold leading-tight transition-colors sm:px-6 sm:text-lg ${lit === v ? "bg-action" : "hover:bg-paper-2"} ${v ? "border-l-[3px] border-ink" : ""}`}
            >
              {v ? <Waypoints className="size-5 shrink-0" strokeWidth={2.5} aria-hidden /> : <EyeOff className="size-5 shrink-0" strokeWidth={2.5} aria-hidden />}
              {v ? t.on : t.off}
            </button>
          ))}
        </div>
        <p className="max-w-[60ch] sm:flex-1">{lit ? t.litCaption : t.darkCaption}</p>
      </div>

      <div className="relative mt-4 min-h-[300px] flex-1">
      <canvas
        ref={canvas}
        role="img"
        aria-label={t.canvas}
        className="t-num absolute inset-0 size-full touch-pan-y"
        onPointerMove={(e) => {
          if (lit) return;
          if (e.pointerType === "mouse") touched.current = true;
          pointer.current = e.clientX - e.currentTarget.getBoundingClientRect().left;
        }}
        onPointerLeave={() => (pointer.current = null)}
      />
      </div>
      <div className="wrap flex justify-between gap-4 pb-5 pt-1 text-[14px]">
        <span className="whitespace-nowrap">{t.axisStart}</span>
        <span className="hidden text-center sm:block">{t.read}</span>
        <span className="whitespace-nowrap">{t.axisEnd}</span>
      </div>
    </section>
  );
}
