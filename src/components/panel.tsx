"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronRight, CircleDollarSign, Clock, EyeOff, FastForward, Pause, Play, RotateCcw, ShieldBan, ShieldCheck, TriangleAlert, Waypoints } from "lucide-react";
import { money, type Ev, type PanelData, type PanelDecision, type PanelRun } from "./panel-data";
import { DICT, type Dict, type Lang } from "@/lib/i18n";
import { SignalGraph } from "./signal-graph";
import { Badge, Button, EmptyState, ErrorState, Skeleton, Toast } from "./ui";

const SPEEDS = [
  { label: "1×", perSec: 12 },
  { label: "4×", perSec: 48 },
  { label: "15×", perSec: 180 },
];
function seqFromHash(d: PanelData): number | null {
  const m = /^#evento-(\d+)$/.exec(typeof location === "undefined" ? "" : location.hash);
  return m ? Math.min(d.events.length - 1, Number(m[1])) : null;
}

const SW = 2.5; // grosor de trazo de los íconos, a juego con los bordes

interface RunView {
  prevented: Set<number>;
  bySeq: Map<number, PanelDecision>;
  run: PanelRun;
}

function view(run: PanelRun): RunView {
  return { prevented: new Set(run.prevented), bySeq: new Map(run.decisions.map((d) => [d.seq, d])), run };
}

function stateAt(events: Ev[], v: RunView, cursor: number) {
  let stolen = 0;
  let blocks = 0;
  let alerts = 0;
  for (let i = 0; i <= cursor && i < events.length; i++) {
    const e = events[i];
    if (e[3] === "payout" && e[9] && !v.prevented.has(e[0])) stolen += e[8];
    const d = v.bySeq.get(e[0]);
    if (d?.action === "BLOCK") blocks++;
    if (d?.action === "ALERT") alerts++;
  }
  return { stolen, blocks, alerts };
}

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

function PanelSkeleton({ t }: { t: Dict }) {
  return (
    <>
      <div id="repeticion" className="block flex flex-col gap-4 p-6 md:col-span-2 lg:col-span-6" aria-busy="true" aria-label={t.player.loading}>
        <Skeleton className="h-6 w-28" />
        <Skeleton className="h-10 w-full max-w-md" />
        <Skeleton className="h-16 w-full" />
        <span className="sr-only">{t.player.loading}…</span>
      </div>
      {[0, 1].map((k) => (
        <div key={k} className="block flex flex-col gap-3 p-5 lg:col-span-3">
          <Skeleton className="h-8 w-48" />
          <div className="grid grid-cols-3 gap-2">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-16" />
            ))}
          </div>
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-7" />
          ))}
        </div>
      ))}
    </>
  );
}

function Timeline({ data, cursor, onSeek, t }: { data: PanelData; cursor: number; onSeek: (c: number) => void; t: Dict }) {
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

function Side({
  t,
  title,
  sub,
  tone,
  state,
  events,
  v,
  cursor,
}: {
  t: Dict;
  title: string;
  sub: string;
  tone: "silo" | "meko";
  state: { stolen: number; blocks: number; alerts: number };
  events: Ev[];
  v: RunView;
  cursor: number;
}) {
  const recent = events.slice(Math.max(0, cursor - 7), cursor + 1).reverse();
  const [flash, setFlash] = useState(0);
  const prev = useRef(state.stolen);
  useEffect(() => {
    if (state.stolen > prev.current) setFlash((f) => f + 1);
    prev.current = state.stolen;
  }, [state.stolen]);
  const meko = tone === "meko";

  return (
    <section aria-label={title} className={`block relative flex min-w-0 flex-col overflow-hidden md:col-span-1 lg:col-span-3 ${meko ? "bg-ok-soft" : "bg-paper-2"}`}>
      <AnimatePresence>
        {flash > 0 && (
          <motion.span key={flash} aria-hidden className="pointer-events-none absolute inset-0 z-10 bg-bad" initial={{ opacity: 0.55 }} animate={{ opacity: 0 }} transition={{ duration: 0.7, ease: "easeOut" }} />
        )}
      </AnimatePresence>
      <div className={`flex items-center gap-3 border-b-[3px] border-ink px-5 py-3 ${meko ? "bg-ok" : "bg-paper"}`}>
        <span className="brut-sm grid size-10 shrink-0 place-items-center bg-paper">
          {meko ? <Waypoints className="size-5" strokeWidth={SW} aria-hidden /> : <EyeOff className="size-5" strokeWidth={SW} aria-hidden />}
        </span>
        <div className="min-w-0">
          <h2 className="t-title text-xl uppercase">{title}</h2>
          <p className="text-[14px]">{sub}</p>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2 p-4">
        <Stat label={t.side.stolen} value={money(state.stolen)} tone={state.stolen > 0 ? "bad" : undefined} />
        <Stat label={t.side.blocks} value={String(state.blocks)} />
        <Stat label={t.side.alerts} value={String(state.alerts)} />
      </div>
      <ul className="t-num flex flex-col gap-1 px-4 pb-4 text-[13px]" aria-live="off">
        {recent.length === 0 && <li className="py-6 text-center text-[15px] text-ink-2">{t.side.waiting}</li>}
        {recent.map((e) => {
          const d = v.bySeq.get(e[0]);
          const stopped = v.prevented.has(e[0]);
          const attack = e[9];
          return (
            <li
              key={e[0]}
              className={`flex min-h-7 items-center gap-2 rounded-[4px] border-2 px-2 ${
                d?.action === "BLOCK" ? "border-ink bg-ok font-bold" : d?.action === "ALERT" ? "border-ink bg-warn font-bold" : attack ? "border-ink bg-bad-soft" : "border-transparent"
              } ${stopped && !d ? "line-through" : ""}`}
            >
              <span className="w-11 shrink-0">#{e[0]}</span>
              {attack ? <span className="size-2 shrink-0 rotate-45 border-[1.5px] border-ink bg-bad" title={t.side.attackerEvent} /> : <span className="size-1.5 shrink-0 rounded-full bg-ink-2" />}
              <span className="truncate">
                {t.names.event[e[3]]} · {e[2]}
                {e[3] === "payout" ? ` · ${money(e[8])}` : ""}
              </span>
              <span className="ml-auto flex shrink-0 items-center gap-1">
                {d?.action === "BLOCK" && (
                  <>
                    <ShieldBan className="size-3.5" strokeWidth={SW} aria-hidden /> {t.side.block}
                  </>
                )}
                {d?.action === "ALERT" && (
                  <>
                    <TriangleAlert className="size-3.5" strokeWidth={SW} aria-hidden /> {t.side.alert}
                  </>
                )}
                {!d && stopped && t.side.stopped}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: "bad" }) {
  return (
    <div className={`brut-sm px-2.5 py-2 ${tone === "bad" ? "bg-bad" : "bg-paper"}`}>
      <p className="t-tag">{label}</p>
      <motion.p key={value} initial={{ scale: tone ? 1.12 : 1 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 500, damping: 22 }} className="t-num origin-left text-xl font-bold sm:text-2xl">
        {value}
      </motion.p>
    </div>
  );
}

type Status = { text: string; tone: "ok" | "bad" | "warn" | "plain"; icon: ReactNode };

function Attacks({ t, data, iso, sha, cursor }: { t: Dict; data: PanelData; iso: RunView; sha: RunView; cursor: number }) {
  const status = (v: RunView, a: PanelData["attacks"][number]): Status => {
    if (cursor < a.firstSeq) return { text: t.attacks.notYet, tone: "plain", icon: <Clock className="size-3.5" strokeWidth={SW} aria-hidden /> };
    const block = v.run.decisions.find((d) => d.action === "BLOCK" && data.events[d.seq][9] === a.id && d.seq <= cursor);
    const stolen = data.events.filter((e) => e[9] === a.id && e[3] === "payout" && e[0] <= cursor && !v.prevented.has(e[0])).reduce((s, e) => s + e[8], 0);
    if (stolen > 0) return { text: t.attacks.stole(money(stolen)), tone: "bad", icon: <CircleDollarSign className="size-3.5" strokeWidth={SW} aria-hidden /> };
    if (block) return { text: t.attacks.stopped(block.seq), tone: "ok", icon: <ShieldCheck className="size-3.5" strokeWidth={SW} aria-hidden /> };
    const alert = v.run.decisions.find((d) => data.events[d.seq][9] === a.id && d.seq <= cursor);
    if (alert) return { text: t.attacks.alert(alert.seq), tone: "warn", icon: <TriangleAlert className="size-3.5" strokeWidth={SW} aria-hidden /> };
    return { text: t.attacks.unseen, tone: "plain", icon: <EyeOff className="size-3.5" strokeWidth={SW} aria-hidden /> };
  };
  return (
    <ul className="flex flex-col gap-3">
      {data.attacks.map((a) => {
        const x = status(iso, a);
        const y = status(sha, a);
        return (
          <li key={a.id} className="brut-sm grid gap-3 bg-paper p-3 sm:grid-cols-[1fr_auto] sm:items-center">
            <div className="min-w-0">
              <p className="font-extrabold">{t.names.attack[a.kind]}</p>
              <p className="text-[14px] text-ink-2">{t.names.attackDesc[a.kind] ?? a.description}</p>
            </div>
            <dl className="grid grid-cols-2 gap-2 sm:w-[300px]">
              <div className="flex flex-col gap-1">
                <dt className="t-tag">{t.attacks.alone}</dt>
                <dd>
                  <Badge tone={x.tone} icon={x.icon}>
                    {x.text}
                  </Badge>
                </dd>
              </div>
              <div className="flex flex-col gap-1">
                <dt className="t-tag">{t.attacks.meko}</dt>
                <dd>
                  <Badge tone={y.tone} icon={y.icon}>
                    {y.text}
                  </Badge>
                </dd>
              </div>
            </dl>
          </li>
        );
      })}
    </ul>
  );
}

function DecisionCard({ t, d, e }: { t: Dict; d: PanelDecision; e: Ev }) {
  const text = (t.explanation[d.seq] ?? d.explanation)?.replace(/\*+/g, ""); // el modelo escribe negritas en Markdown
  const block = d.action === "BLOCK";
  return (
    <article className="brut-sm bg-paper p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={block ? "ok" : "warn"} icon={block ? <ShieldBan className="size-3.5" strokeWidth={SW} aria-hidden /> : <TriangleAlert className="size-3.5" strokeWidth={SW} aria-hidden />}>
          {block ? t.side.block : t.side.alert}
        </Badge>
        <span className="t-num text-[14px] font-bold">
          #{d.seq} · {t.names.event[e[3]]} · {e[2]} · {e[4]}
        </span>
        <span className="t-num ml-auto text-[14px]">{d.score} pts</span>
      </div>
      {text && <p className="mt-3 leading-relaxed">{text}</p>}
      {text && t.explanation[d.seq] && t.decisions.translated && <p className="mt-1 text-[13px] text-ink-2">{t.decisions.translated}</p>}
      <ul className="mt-3 flex flex-col gap-1.5 border-t-2 border-dashed border-ink pt-3">
        {d.reasons.map((r, i) => {
          const remembered = r.fromSeq < d.seq;
          return (
            <li key={i} className="flex gap-2 text-[14px] leading-snug">
              <span className="t-num w-7 shrink-0 font-bold">+{r.points}</span>
              <span>
                <b>{t.names.signal[r.kind] ?? r.kind}</b> · {t.names.agent[r.agent] ?? r.agent} · #{r.fromSeq}
                {remembered && (
                  <span className="ml-1.5 inline-block rounded-[4px] border-[1.5px] border-ink bg-ok px-1.5 text-[12px] font-bold">{t.decisions.remembered}</span>
                )}
              </span>
            </li>
          );
        })}
      </ul>
      {d.trace && <TraceDetails t={t} d={d} trace={d.trace} />}
      {!e[9] && (
        <p className="mt-3 flex items-center gap-1.5 text-[14px] font-bold">
          <TriangleAlert className="size-4" strokeWidth={SW} aria-hidden /> {t.decisions.falseAlert}
        </p>
      )}
    </article>
  );
}

/* Lo que el Investigador hizo, en orden, con los identificadores para buscarlo en Meko. */
function TraceDetails({ t, d, trace }: { t: Dict; d: PanelDecision; trace: NonNullable<PanelDecision["trace"]> }) {
  const n = (x: number) => x.toLocaleString("en-US");
  const [es, en] = trace.guide.split(/ \(|\)$/); // la guía titula cada patrón «español (english)»
  const guide = t.locale.startsWith("en") ? (en ?? es) : es;
  return (
    <details className="group mt-3 border-t-2 border-dashed border-ink pt-1 text-[14px]">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 font-bold [&::-webkit-details-marker]:hidden">
        <ChevronRight className="size-5 shrink-0 transition-transform group-open:rotate-90 motion-reduce:transition-none" strokeWidth={SW} aria-hidden />
        {t.trace.open}
      </summary>
      <ol className="flex list-decimal flex-col gap-1 pl-6 marker:font-bold">
        <li>{t.trace.recalled(d.memoryHits)}</li>
        <li>{t.trace.scored(d.score, d.action === "BLOCK" ? t.side.block : t.side.alert)}</li>
        <li>
          {t.trace.guide} <b>{guide}</b>
        </li>
        <li>{t.trace.wrote(n(trace.inputTokens), n(trace.outputTokens))}</li>
      </ol>
      <dl className="t-num mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[12px]">
        <dt className="font-bold">{t.trace.id}</dt>
        <dd className="break-all">{trace.messageId}</dd>
        {trace.reportHash && (
          <>
            <dt className="font-bold">{t.trace.report}</dt>
            <dd className="break-all">{trace.reportHash}</dd>
          </>
        )}
      </dl>
    </details>
  );
}

function Footer({ t: tr, data }: { t: Dict; data: PanelData }) {
  const t = data.explainTotals;
  return (
    <footer className="block flex flex-col gap-2 bg-paper-2 p-5 text-[14px] md:col-span-2 lg:col-span-6">
      <p>
        <b>{tr.footer.synthetic}</b> {tr.footer.syntheticText}
        {data.source.meko ? tr.footer.inMeko : ""}
        {data.source.conversationId ? (
          <>
            {" "}
            ({tr.footer.conversation} <code className="t-num break-all">{data.source.conversationId}</code>)
          </>
        ) : null}
        .
      </p>
      {t && (
        <p>
          {tr.footer.explained(data.explainModel ?? "", t.calls, (t.inputTokens + t.outputTokens).toLocaleString("en-US"), t.kbSearches, t.traces, t.artifacts)}
        </p>
      )}
      <p>
        <a className="inline-flex min-h-11 items-center font-bold underline decoration-2 underline-offset-4" href="https://github.com/ALFA117/contextcon-atacante">
          github.com/ALFA117/contextcon-atacante
        </a>
      </p>
    </footer>
  );
}
