"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { motion } from "motion/react";
import { Lock, Pause, Play, ShieldCheck, TriangleAlert } from "lucide-react";
import { DICT, forRun, type Lang } from "@/lib/i18n";
import { Swatch } from "./accounts-board";
import { Attacks } from "./panel-attacks";
import { DecisionCard } from "./panel-decision";
import { Side } from "./panel-side";
import { Timeline } from "./panel-timeline";
import { SignalGraph } from "./signal-graph";
import { Footer, PanelSkeleton } from "./panel-footer";
import { money, type PanelData } from "./panel-data";
import { SW, seqFromHash, stateAt, view } from "./panel-state";
import { Button, EmptyState, ErrorState, Segmented, Toast } from "./ui";

/* Corridas que se pueden repetir: la 42 es la corrida real en Meko; la 7 y la 1337, repeticiones locales con las mismas reglas. */
const RUNS = [
  { seed: 42, url: "/panel-data.json" },
  { seed: 7, url: "/runs/seed-7.json" },
  { seed: 1337, url: "/runs/seed-1337.json" },
];

const SPEEDS = [
  { label: "1×", perSec: 12 },
  { label: "4×", perSec: 48 },
  { label: "15×", perSec: 180 },
];

/* La repetición y todo lo que depende de ella: una idea por sección. */
export function Panel({ after, lang = "es" }: { after?: ReactNode; lang?: Lang }) {
  const base = DICT[lang];
  const [data, setData] = useState<PanelData | null>(null);
  const t = useMemo(() => forRun(base, data?.source.meko ?? true), [base, data]);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [cursor, setCursor] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [selected, setSelected] = useState<number | null>(null);
  const [toast, setToast] = useState(false);
  const [run, setRun] = useState(0);

  useEffect(() => {
    let alive = true;
    fetch(RUNS[run].url)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(base.error.status(r.status)))))
      .then((d: PanelData) => {
        if (!alive) return;
        setData(d);
        const s = run === 0 ? seqFromHash(d) : null;
        if (s !== null) {
          setCursor(s);
          if (d.shared.decisions.some((x) => x.seq === s)) setSelected(s);
        }
      })
      .catch((e: Error) => alive && setError(e.message === "Failed to fetch" ? base.error.offline : e.message));
    return () => {
      alive = false;
    };
  }, [attempt, base, run]);

  const pickRun = (i: number) => {
    if (i === run) return;
    setPlaying(false);
    setCursor(-1);
    setSelected(null);
    if (location.hash.startsWith("#evento-")) history.replaceState(null, "", location.pathname);
    setRun(i);
  };

  const iso = useMemo(() => (data ? view(data.isolated) : null), [data]);
  const sha = useMemo(() => (data ? view(data.shared) : null), [data]);
  const users = useMemo(() => [...new Set(data?.events.map((e) => e[2]))].sort(), [data]);
  const total = data?.events.length ?? 0;
  const done = cursor >= total - 1 && total > 0;

  // Link directo a un momento: /#evento-1653 abre la repetición en ese evento con su decisión.
  useEffect(() => {
    if (!data || data.seed !== 42) return;
    if (seqFromHash(data) !== null) {
      history.scrollRestoration = "manual";
      setTimeout(() => document.getElementById("repeticion")?.scrollIntoView({ block: "start", behavior: "instant" }), 150);
    }
    const onHash = () => {
      const s = seqFromHash(data);
      if (s === null) return;
      setPlaying(false);
      setCursor(s);
      if (data.shared.decisions.some((x) => x.seq === s)) setSelected(s);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [data]);

  const acc = useRef(0);
  useEffect(() => {
    if (!playing || !data) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      acc.current += ((now - last) / 1000) * SPEEDS[speed].perSec;
      last = now;
      const step = Math.floor(acc.current);
      if (step > 0) {
        acc.current -= step;
        setCursor((c) => {
          const next = Math.min(c + step, data.events.length - 1);
          if (next >= data.events.length - 1) {
            setPlaying(false);
            setToast(true);
          }
          return next;
        });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, speed, data]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(false), 7000);
    return () => clearTimeout(t);
  }, [toast]);

  const toggle = useCallback(() => {
    if (done) setCursor(-1);
    setPlaying((p) => !p);
  }, [done]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (e.code === "Space" && tag !== "BUTTON" && tag !== "A") {
        e.preventDefault();
        toggle();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle]);

  if (error)
    return (
      <ErrorState
        cause={t.error.cause(error)}
        fix={t.error.fix}
        labels={t.error}
        onRetry={() => {
          setError(null);
          setAttempt((a) => a + 1);
        }}
      />
    );
  if (!data || !iso || !sha) return <PanelSkeleton t={t} />;

  // Antes de darle play, ataques y decisiones muestran la corrida completa para que la página nunca se vea vacía.
  const shown = cursor < 0 ? total - 1 : cursor;
  const now = cursor >= 0 ? data.events[cursor] : null;
  const isoState = stateAt(data.events, iso, cursor);
  const shaState = stateAt(data.events, sha, cursor);
  const flagged = sha.run.decisions.filter((d) => d.seq <= shown).reverse();
  const selectedDecision = selected !== null && selected <= shown ? (sha.bySeq.get(selected) ?? null) : (flagged[0] ?? null);
  const endIso = stateAt(data.events, iso, total - 1).stolen;
  const endSha = stateAt(data.events, sha, total - 1).stolen;

  return (
    <>
      {/* 1. Repetición: la acción principal y los dos sistemas lado a lado */}
      <section id="repeticion" aria-labelledby="rep-title" className="section border-t border-line bg-surface">
        <div className="wrap">
          <h2 id="rep-title" className="h2">
            {t.player.title}
          </h2>
          <p className="lead mt-4">{t.player.sub}</p>
          <div className="panel mt-10 p-5 sm:px-7 sm:pb-6 sm:pt-5">
            <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line pb-5">
              <span className="font-semibold" aria-hidden>
                {t.player.run}
              </span>
              <Segmented label={t.player.run} value={run} onChange={pickRun} options={RUNS.map((r, i) => ({ value: i, label: t.player.runLabel(r.seed) }))} />
              <p className="small min-w-[16rem] flex-1" aria-live="polite">
                {data.source.meko ? t.player.runMeko : t.player.runLocal}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-3">
              <Button variant="primary" onClick={toggle} className="min-w-[150px] max-sm:w-full" icon={playing ? <Pause className="size-5" fill="currentColor" strokeWidth={0} aria-hidden /> : <Play className="size-5" fill="currentColor" strokeWidth={0} aria-hidden />}>
                {playing ? t.player.pause : done ? t.player.again : t.player.play}
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  setPlaying(false);
                  setCursor(total - 1);
                  setToast(true);
                }}
                disabled={done}
              >
                {t.player.end}
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  setPlaying(false);
                  setCursor(-1);
                  setSelected(null);
                }}
                disabled={cursor < 0}
              >
                {t.player.reset}
              </Button>
              <div className="flex items-center gap-3 sm:ml-auto">
                <span className="small" aria-hidden>
                  {t.player.speed}
                </span>
                <Segmented label={t.player.speed} value={speed} onChange={setSpeed} options={SPEEDS.map((s, i) => ({ value: i, label: s.label }))} />
              </div>
            </div>
            <div className="mt-3">
              <Timeline data={data} cursor={cursor} onSeek={(c) => setCursor(c)} t={t} />
            </div>
            <div className="small flex flex-wrap items-center justify-between gap-x-8 gap-y-2">
              <span className="font-medium text-ink">
                {now ? `${t.player.eventOf(cursor, total - 1)}, ${new Date(now[1]).toLocaleString(t.locale, { weekday: "long", hour: "2-digit", minute: "2-digit", timeZone: "America/Mexico_City" })}` : t.player.notStarted}
              </span>
              <span className="flex flex-wrap gap-x-6 gap-y-1">
                <span className="flex items-center gap-2">
                  <span className="h-3.5 w-[3px] rounded-full bg-brand" aria-hidden /> {t.player.legendBlock}
                </span>
                <span className="flex items-center gap-2">
                  <span className="size-2.5 rounded-full bg-bad" aria-hidden /> {t.player.legendPayout}
                </span>
              </span>
            </div>
          </div>
          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            <Side t={t} title={t.side.alone} sub={t.side.aloneSub} tone="silo" state={isoState} events={data.events} users={users} v={iso} cursor={cursor} />
            <Side t={t} title={t.side.meko} sub={t.side.mekoSub} tone="meko" state={shaState} events={data.events} users={users} v={sha} cursor={cursor} />
          </div>
          <ul className="small mt-5 flex flex-wrap gap-x-7 gap-y-2" aria-label={t.board.legend}>
            {(["probed", "blocked", "drained", "alert"] as const).map((k) => (
              <li key={k} className="flex items-center gap-2">
                <Swatch s={k} /> {t.board[k]}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 2. Ataque por ataque, sobre las 72 horas */}
      <section id="ataques" aria-labelledby="ataques-title" className="section wrap">
        <h2 id="ataques-title" className="h2 mb-12 max-w-[30ch]">{t.attacks.title}</h2>
        <Attacks t={t} data={data} iso={iso} sha={sha} cursor={shown} />
      </section>

      {/* 3. Decisiones: lista, explicación y lo que recordó la memoria */}
      <section id="decisiones" aria-labelledby="dec-title" className="section border-t border-line bg-surface">
        <div className="wrap">
          <h2 id="dec-title" className="h2">
            {t.decisions.title}
          </h2>
          <p className="lead mt-4 max-w-[56ch]">{t.decisions.sub}</p>
          {flagged.length === 0 ? (
            <EmptyState icon={<ShieldCheck className="size-6 text-brand" strokeWidth={SW} aria-hidden />} title={t.decisions.emptyTitle} hint={t.decisions.emptyHint(sha.run.decisions[0]?.seq ?? 0, playing)} />
          ) : (
            <div className="mt-10 grid items-start gap-5 lg:grid-cols-[280px_minmax(0,1fr)] lg:gap-8">
              <ul aria-label={t.decisions.list} className="-mx-5 flex snap-x scroll-px-5 gap-2 overflow-x-auto px-5 pb-2 sm:-mx-8 sm:px-8 lg:mx-0 lg:flex-col lg:gap-1 lg:overflow-visible lg:p-0">
                {flagged.map((d) => {
                  const on = selectedDecision?.seq === d.seq;
                  const e = data.events[d.seq];
                  const block = d.action === "BLOCK";
                  return (
                    <li key={d.seq} className="shrink-0 snap-start">
                      <button
                        data-seq={d.seq}
                        onClick={() => {
                          setSelected(d.seq);
                          // Los enlaces directos apuntan a la corrida 42; en las otras no se escribe para no abrir otro evento.
                          if (data.seed === 42) history.replaceState(null, "", `#evento-${d.seq}`);
                        }}
                        aria-pressed={on}
                        className={`flex min-h-[60px] w-full cursor-pointer items-center gap-3 rounded-control px-3 text-left leading-tight transition-colors max-lg:pr-5 ${on ? "bg-paper shadow-[inset_0_0_0_2px_var(--brand)]" : "max-lg:bg-paper hover:bg-ink/6"}`}
                      >
                        {block ? <Lock className="size-5 shrink-0 text-brand" strokeWidth={SW} aria-label={t.decisions.block} /> : <TriangleAlert className="size-5 shrink-0 text-warn" strokeWidth={SW} aria-label={t.decisions.alert} />}
                        <span>
                          <span className="block text-[16px] font-semibold">
                            {t.names.event[e[3]]}, {e[2]}
                          </span>
                          <span className="small mt-0.5 block">{t.decisions.event(d.seq)}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              {selectedDecision && (
                <motion.div key={selectedDecision.seq} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2, ease: "easeOut" }} className="panel min-w-0 p-5 sm:p-9">
                  <DecisionCard t={t} d={selectedDecision} e={data.events[selectedDecision.seq]} translatable={data.seed === 42} />
                  <div id="grafo" className="mt-8 border-t border-line pt-8">
                    <h3 className="h3">{t.graph.title}</h3>
                    <div className="mt-5">
                      <SignalGraph t={t.graph} data={data} d={selectedDecision} />
                    </div>
                    <ul className="small mt-5 hidden flex-wrap gap-x-8 gap-y-2 sm:flex">
                      <li className="flex items-center gap-2.5">
                        <span className="h-[3px] w-5 rounded-full bg-ink" aria-hidden /> {t.graph.plain}
                      </li>
                      <li className="flex items-center gap-2.5">
                        <span className="h-[3px] w-5 rounded-full bg-brand" aria-hidden /> {t.graph.remembered}
                      </li>
                    </ul>
                  </div>
                </motion.div>
              )}
            </div>
          )}
        </div>
      </section>

      {after}
      <Footer t={t} data={data} />

      <Toast show={toast} onClose={() => setToast(false)} closeLabel={t.toast.close}>
        <p className="font-semibold">{t.toast.title}</p>
        <p>
          {t.toast.alone}
          <b className="font-semibold">{money(endIso)}</b>
          {t.toast.meko}
          <b className="font-semibold">{money(endSha)}</b>.
        </p>
      </Toast>
    </>
  );
}
