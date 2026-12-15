"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { FastForward, Pause, Play, RotateCcw, ShieldBan, ShieldCheck, TriangleAlert } from "lucide-react";
import { DICT, type Lang } from "@/lib/i18n";
import { Attacks } from "./panel-attacks";
import { DecisionCard } from "./panel-decision";
import { Side } from "./panel-side";
import { Timeline } from "./panel-timeline";
import { SignalGraph } from "./signal-graph";
import { Footer, PanelSkeleton } from "./panel-footer";
import { money, type PanelData } from "./panel-data";
import { SW, seqFromHash, stateAt, view } from "./panel-state";
import { Button, EmptyState, ErrorState, Toast } from "./ui";

const SPEEDS = [
  { label: "1×", perSec: 12 },
  { label: "4×", perSec: 48 },
  { label: "15×", perSec: 180 },
];
function BlockHead({ tag, tone, title, hint }: { tag: string; tone: string; title: string; hint?: string }) {
  return (
    <div className="mb-4 flex flex-col gap-1.5">
      <span className={`t-tag self-start rounded-[4px] border-2 border-ink px-2 py-0.5 ${tone}`}>{tag}</span>
      <h2 className="t-title text-2xl sm:text-3xl">{title}</h2>
      {hint && <p className="text-ink-2">{hint}</p>}
    </div>
  );
}

/* Las celdas del panel se montan dentro de la retícula bento de la página. */
export function Panel({ aside, after, lang = "es" }: { aside?: ReactNode; after?: ReactNode; lang?: Lang }) {
  const t = DICT[lang];
  const [data, setData] = useState<PanelData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [cursor, setCursor] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [selected, setSelected] = useState<number | null>(null);
  const [toast, setToast] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch("/panel-data.json")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(t.error.status(r.status)))))
      .then((d: PanelData) => {
        if (!alive) return;
        setData(d);
        const s = seqFromHash(d);
        if (s !== null) {
          setCursor(s);
          if (d.shared.decisions.some((x) => x.seq === s)) setSelected(s);
        }
      })
      .catch((e: Error) => alive && setError(e.message === "Failed to fetch" ? t.error.offline : e.message));
    return () => {
      alive = false;
    };
  }, [attempt, t]);

  const iso = useMemo(() => (data ? view(data.isolated) : null), [data]);
  const sha = useMemo(() => (data ? view(data.shared) : null), [data]);
  const total = data?.events.length ?? 0;
  const done = cursor >= total - 1 && total > 0;

  // Link directo a un momento: /#evento-1653 abre la repetición en ese evento con su decisión.
  useEffect(() => {
    if (!data) return;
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

  const now = cursor >= 0 ? data.events[cursor] : null;
  const isoState = stateAt(data.events, iso, cursor);
  const shaState = stateAt(data.events, sha, cursor);
  const flagged = sha.run.decisions.filter((d) => d.seq <= cursor).reverse();
  const selectedDecision = selected !== null && selected <= cursor ? (sha.bySeq.get(selected) ?? null) : (flagged[0] ?? null);
  const endIso = stateAt(data.events, iso, total - 1).stolen;
  const endSha = stateAt(data.events, sha, total - 1).stolen;

  return (
    <>
      {/* 1 · Reproductor: la acción principal, el bloque más ancho */}
      <section id="repeticion" aria-labelledby="rep-title" className="block flex flex-col gap-5 p-5 sm:p-6 md:col-span-2 lg:col-span-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex flex-col gap-1.5">
            <span className="t-tag self-start rounded-[4px] border-2 border-ink bg-action px-2 py-0.5">{t.player.tag}</span>
            <h2 id="rep-title" className="t-title text-3xl sm:text-4xl">
              {t.player.title}
            </h2>
            <p className="text-ink-2">{t.player.sub}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="action"
              onClick={toggle}
              className="min-w-[170px] text-lg"
              icon={playing ? <Pause className="size-5" strokeWidth={SW} aria-hidden /> : <Play className="size-5" strokeWidth={SW} aria-hidden />}
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span key={playing ? "p" : done ? "r" : "s"} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.12 }}>
                  {playing ? t.player.pause : done ? t.player.again : t.player.play}
                </motion.span>
              </AnimatePresence>
            </Button>
            <Button
              onClick={() => {
                setPlaying(false);
                setCursor(total - 1);
                setToast(true);
              }}
              disabled={done}
              icon={<FastForward className="size-5" strokeWidth={SW} aria-hidden />}
            >
              {t.player.end}
            </Button>
            <div role="radiogroup" aria-label={t.player.speed} className="brut-sm flex overflow-hidden bg-paper">
              {SPEEDS.map((s, i) => (
                <button
                  key={s.label}
                  role="radio"
                  aria-checked={speed === i}
                  onClick={() => setSpeed(i)}
                  className={`t-num min-h-11 min-w-12 cursor-pointer px-2 font-bold transition-colors not-first:border-l-2 not-first:border-ink ${speed === i ? "bg-ink text-paper" : "hover:bg-paper-2"}`}
                >
                  {s.label}
                </button>
              ))}
            </div>
            <button
              onClick={() => {
                setPlaying(false);
                setCursor(-1);
                setSelected(null);
              }}
              aria-label={t.player.reset}
              className="brut-sm press grid size-12 place-items-center bg-paper"
            >
              <RotateCcw className="size-5" strokeWidth={SW} aria-hidden />
            </button>
          </div>
        </div>
        <Timeline data={data} cursor={cursor} onSeek={(c) => setCursor(c)} t={t} />
        <div className="t-num flex items-center justify-between text-[15px] font-bold">
          <span>
            {t.player.event} #{Math.max(cursor, 0)} / {total - 1}
          </span>
          <span>{now ? new Date(now[1]).toLocaleString(t.locale, { weekday: "short", hour: "2-digit", minute: "2-digit", timeZone: "America/Mexico_City" }) : t.player.notStarted}</span>
        </div>
      </section>

      {/* 2 · Los dos lados */}
      <Side t={t} title={t.side.alone} sub={t.side.aloneSub} tone="silo" state={isoState} events={data.events} v={iso} cursor={cursor} />
      <Side t={t} title={t.side.meko} sub={t.side.mekoSub} tone="meko" state={shaState} events={data.events} v={sha} cursor={cursor} />

      {/* 3 · Ataque por ataque */}
      <section id="ataques" className="block p-5 sm:p-6 md:col-span-2 lg:col-span-4">
        <BlockHead tag={t.attacks.tag} tone="bg-bad" title={t.attacks.title} />
        <Attacks t={t} data={data} iso={iso} sha={sha} cursor={cursor} />
      </section>

      {aside}

      {/* 4 · Decisiones */}
      <section id="decisiones" className="block flex min-w-0 flex-col p-5 sm:p-6 md:col-span-2 lg:col-span-3">
        <BlockHead tag={t.decisions.tag} tone="bg-info" title={t.decisions.title} />
        {flagged.length === 0 ? (
          <EmptyState icon={<ShieldCheck className="size-6" strokeWidth={SW} aria-hidden />} title={t.decisions.emptyTitle} hint={t.decisions.emptyHint} />
        ) : (
          <div className="flex flex-col gap-4">
            <div className="flex max-h-[124px] flex-wrap gap-2 overflow-y-auto p-1">
              {flagged.map((d) => {
                const on = selectedDecision?.seq === d.seq;
                return (
                  <button
                    key={d.seq}
                    onClick={() => {
                      setSelected(d.seq);
                      history.replaceState(null, "", `#evento-${d.seq}`);
                    }}
                    aria-pressed={on}
                    className={`brut-sm press t-num flex min-h-11 items-center gap-1.5 px-3 font-bold ${on ? (d.action === "BLOCK" ? "bg-ok" : "bg-warn") : "bg-paper"}`}
                  >
                    {d.action === "BLOCK" ? <ShieldBan className="size-4" strokeWidth={SW} aria-label={t.decisions.block} /> : <TriangleAlert className="size-4" strokeWidth={SW} aria-label={t.decisions.alert} />}#{d.seq}
                  </button>
                );
              })}
            </div>
            <AnimatePresence mode="wait" initial={false}>
              {selectedDecision && (
                <motion.div key={selectedDecision.seq} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.15, ease: "easeOut" }}>
                  <DecisionCard t={t} d={selectedDecision} e={data.events[selectedDecision.seq]} />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </section>

      {/* 5 · Grafo de memoria */}
      <section aria-labelledby="graph-title" className="block flex min-w-0 flex-col bg-ok-soft p-5 sm:p-6 md:col-span-2 lg:col-span-3">
        <div className="mb-4 flex flex-col gap-1.5">
          <span className="t-tag self-start rounded-[4px] border-2 border-ink bg-ok px-2 py-0.5">{t.graph.tag}</span>
          <h2 id="graph-title" className="t-title text-2xl sm:text-3xl">
            {t.graph.title}
          </h2>
        </div>
        <div className="brut-sm overflow-x-auto bg-paper p-2">
          <div className="min-w-[540px]">
            <SignalGraph t={t.graph} data={data} decisions={sha.run.decisions} cursor={cursor} focus={selectedDecision?.seq ?? null} />
          </div>
        </div>
      </section>

      {after}
      <Footer t={t} data={data} />

      <Toast show={toast} onClose={() => setToast(false)} closeLabel={t.toast.close}>
        <p className="font-extrabold">{t.toast.title}</p>
        <p>
          {t.toast.alone}
          <b className="t-num">{money(endIso)}</b>
          {t.toast.meko}
          <b className="t-num">{money(endSha)}</b>.
        </p>
      </Toast>
    </>
  );
}
