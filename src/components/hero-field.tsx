"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { HOW } from "@/lib/how-i18n";
import { CENTRO_PATH, DICT, money, type Lang } from "@/lib/i18n";
import type { FieldData } from "./field-data";
import { MagneticLink } from "./motion/magnetic-link";
import { useReduced } from "./motion/use-reduced";
import { SceneImage } from "./scene-image";
import { buttonClass, Segmented } from "./ui";

const SWEEP_MS = 7000; // lo que tarda la luz en recorrer las 72 horas
const THREAD_MS = 1500;
// El lienzo no lee variables CSS por sí solo: se copian de los tokens y se vuelven a leer si cambia el tema.
function palette() {
  const css = getComputedStyle(document.documentElement);
  const v = (n: string) => css.getPropertyValue(n).trim();
  return { INK: v("--ink"), PAPER: v("--paper"), MUTED: v("--ink-2"), DOT: v("--dot"), FAINT: v("--line"), BRAND: v("--brand"), BAD: v("--bad") };
}

/* Portada: los eventos reales de la corrida. A oscuras, un agente solo ilumina sus últimas 2 horas;
   con la memoria compartida se prende la luz y aparecen los hilos que unen eventos lejanos. */
export function HeroField({ lang, field, stats }: { lang: Lang; field: FieldData; stats: { events: number; attacks: number; isoStolen: number; shaStolen: number; isoInTime: number; shaInTime: number; shaFalseAlerts: number } }) {
  const t = DICT[lang].hero;
  const reduced = useReduced();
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
    const P = palette();
    // El reloj arranca cuando la gráfica se ve, no al cargar: si no, la pasada a oscuras y los hilos corren sin público.
    let start = 0;

    const draw = (now: number) => {
      const el = start ? Math.max(0, now - start) : 0;
      const padX = 16;
      const x = (v: number) => padX + (v / 10000) * (w - padX * 2);
      const top = 28;
      const rowH = (h - top - 8) / field.rows;
      const y = (row: number) => top + (row + 0.5) * rowH;
      const r = Math.max(1.2, Math.min(2.4, rowH * 0.34));
      const font = (size: number) => `600 ${size}px ${getComputedStyle(cv).fontFamily}`;
      const dot = (px: number, row: number, radius: number) => {
        ctx.beginPath();
        ctx.arc(x(px), y(row), radius, 0, 7);
        ctx.fill();
      };
      ctx.clearRect(0, 0, w, h);

      if (!lit) {
        const auto = ((el % (SWEEP_MS + 600)) / SWEEP_MS) * (10000 + field.window);
        const head = pointer.current !== null ? ((pointer.current - padX) / (w - padX * 2)) * 10000 + field.window / 2 : auto;
        const a = x(Math.max(0, head - field.window));
        const b = x(Math.min(10000, head));
        ctx.fillStyle = P.FAINT;
        for (const [px, row] of field.points) dot(px, row, r);
        if (b > a) {
          const bw = Math.max(b - a, 6);
          ctx.fillStyle = P.PAPER;
          ctx.fillRect(a, top - 4, bw, h - top);
          ctx.strokeStyle = P.INK;
          ctx.lineWidth = 1.5;
          ctx.strokeRect(a, top - 4, bw, h - top);
          ctx.font = font(14);
          ctx.fillStyle = P.INK;
          const tw = ctx.measureText(t.beam).width;
          ctx.fillText(t.beam, Math.min(Math.max((a + b) / 2 - tw / 2, 4), w - tw - 4), 15);
          for (const [px, row, kind] of field.points) {
            if (px < head - field.window || px > head) continue;
            ctx.fillStyle = kind ? P.BAD : P.MUTED;
            dot(px, row, kind ? r * 2 : r);
          }
        }
        return start > 0;
      }

      const k = reduced ? 1 : Math.min(1, el / THREAD_MS);
      const p = 1 - Math.pow(1 - k, 3);
      ctx.fillStyle = P.DOT;
      for (const [px, row] of field.points) dot(px, row, r);
      // Hilos: señales que otros agentes guardaron horas antes y que la memoria une en un bloqueo.
      ctx.strokeStyle = P.BRAND;
      ctx.lineWidth = 2;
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
      ctx.fillStyle = P.BAD;
      for (const [px, row, kind] of field.points) if (kind && px <= p * 10000) dot(px, row, Math.max(r * 1.7, 3));
      // Etiqueta en el punto donde cada hilo termina en un bloqueo.
      const size = w < 480 ? 13 : 14;
      ctx.font = font(size);
      for (const th of field.threads) {
        const [bx, brow] = th.block;
        if (bx > p * 10000) continue;
        const text = t.thread[th.kind];
        const tw = ctx.measureText(text).width + 16;
        const cx = Math.min(Math.max(x(bx) + 8, 4), w - tw - 4);
        const cy = Math.min(Math.max(y(brow) - 13, 2), h - 28);
        ctx.fillStyle = P.BRAND;
        ctx.beginPath();
        ctx.roundRect(cx, cy, tw, 26, 6);
        ctx.fill();
        ctx.fillStyle = P.PAPER;
        ctx.fillText(text, cx + 8, cy + 18);
      }
      return start > 0 && k < 1;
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
    const io = new IntersectionObserver(
      ([e]) => {
        visible = e.isIntersecting;
        if (!start && e.intersectionRatio >= 0.55) start = performance.now();
        if (visible) kick();
      },
      { threshold: [0, 0.55] },
    );
    io.observe(cv);
    document.addEventListener("visibilitychange", kick);
    const scheme = matchMedia("(prefers-color-scheme: dark)");
    const retheme = () => {
      Object.assign(P, palette());
      kick();
    };
    scheme.addEventListener("change", retheme);
    return () => {
      scheme.removeEventListener("change", retheme);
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
    <section id="inicio" aria-labelledby="inicio-title">
      {/* La escena cuenta lo mismo que las cifras: sin memoria, las cuentas están sueltas y el atacante (la esfera roja) se va;
          con memoria, los hilos las unen y lo dejan atrapado. */}
      <div className="scene scene-hero flex lg:items-center">
        <SceneImage shot="solo" first />
        <div aria-hidden className="scene-lit absolute inset-0" data-on={lit}>
          <SceneImage shot="meko" />
        </div>
        <div aria-hidden className="scene-veil" />
        <div className="wrap relative pt-9 sm:pt-12 lg:py-14">
          <div className="lg:max-w-[52%]">
            <h1 id="inicio-title" className="h1 h1-hero sube whitespace-pre-line lg:max-w-[10.5em]">
              {t.h1[0]}
              <span className="marca" data-t={t.h1[1]} data-on={lit}>
                {t.h1[1]}
              </span>
              {t.h1[2]}
            </h1>
            <p className="lead sube mt-5 max-w-[38ch] text-ink! lg:max-w-[34ch] [--i:1] lg:mt-7">{t.lead}</p>
            <div className="sube mt-7 flex flex-wrap gap-3 [--i:2] lg:mt-9">
              <MagneticLink href={CENTRO_PATH[lang]} wrapClassName="max-sm:flex-1" className={`${buttonClass("primary")} max-sm:px-3`}>
                {t.cta}
              </MagneticLink>
              <a href="#intenta" className={`${buttonClass("secondary")} max-sm:flex-1 max-sm:px-3`}>
                {t.cta2}
              </a>
            </div>
            {/* En pantallas angostas la barra no tiene espacio para «Cómo funciona»: el enlace va aquí. */}
            <Link href={HOW[lang].path} className="link mt-2 flex w-fit gap-1.5 md:hidden">
              {HOW[lang].nav}
              <ArrowRight className="size-4" strokeWidth={2} aria-hidden />
            </Link>
          </div>
        </div>
      </div>

      <div className="wrap mt-4 sm:mt-5">
        <div className="panel grid gap-x-12 gap-y-8 p-5 sm:p-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <div className="flex flex-col">
            {/* Las dos cifras lado a lado y con el mismo peso; el interruptor cambia la escena y lo que dibuja la gráfica. */}
            <dl className="grid grid-cols-2 gap-x-4 gap-y-1 sm:grid-cols-[1.35fr_1fr] sm:gap-x-8">
              {[
                { label: t.off, stolen: stats.isoStolen, inTime: stats.isoInTime, alerts: 0, cls: "text-bad" },
                { label: t.on, stolen: stats.shaStolen, inTime: stats.shaInTime, alerts: stats.shaFalseAlerts, cls: "memo w-fit" },
              ].map((s) => (
                <div key={s.label} className="flex flex-col gap-1.5">
                  <dt className="font-semibold">{s.label}</dt>
                  <dd className={`fig-1 py-[0.06em] max-[430px]:text-[1.75rem] ${s.cls}`}>{money(s.stolen)}</dd>
                  <dd className="small max-sm:text-[14px]">{t.result(s.inTime, stats.attacks, s.alerts)}</dd>
                </div>
              ))}
            </dl>
            <Segmented label={t.switch} value={lit} onChange={pick} className="mt-6 w-full sm:w-fit" options={[{ value: false, label: t.off }, { value: true, label: t.on }]} />
            {/* Los dos textos ocupan la misma celda: el alto es siempre el del más largo y el panel no encoge al prender la luz. */}
            <div className="mt-6 grid">
              <p className={`[grid-area:1/1] ${lit ? "" : "invisible"}`} aria-hidden={!lit}>
                {t.litCaption}
              </p>
              <p className={`[grid-area:1/1] ${lit ? "invisible" : ""}`} aria-hidden={lit}>
                {t.darkCaption}
              </p>
            </div>
            <p className="small mt-auto pt-5">{t.facts}</p>
          </div>
          <div className="min-w-0">
            <div className="relative h-[260px] overflow-hidden rounded-[16px] bg-surface sm:h-[330px]">
              <canvas
                ref={canvas}
                role="img"
                aria-label={t.canvas}
                className="absolute inset-0 size-full touch-pan-y"
                onPointerMove={(e) => {
                  if (lit) return;
                  if (e.pointerType === "mouse") touched.current = true;
                  pointer.current = e.clientX - e.currentTarget.getBoundingClientRect().left;
                }}
                onPointerLeave={() => (pointer.current = null)}
              />
            </div>
            <div className="small mt-2 flex justify-between gap-4">
              <span>{t.axisStart}</span>
              <span>{t.axisEnd}</span>
            </div>
            <p className="small mt-3">{t.read(stats.events.toLocaleString("en-US"))}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
