"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CircleDollarSign, Clock, EyeOff, FastForward, Pause, Play, RotateCcw, ShieldBan, ShieldCheck, TriangleAlert, Waypoints } from "lucide-react";
import { AGENT_NAMES, ATTACK_NAMES, EVENT_NAMES, SIGNAL_NAMES, money, type Ev, type PanelData, type PanelDecision, type PanelRun } from "./panel-data";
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
export function Panel({ aside }: { aside?: ReactNode }) {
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
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`el servidor respondió ${r.status}`))))
      .then((d: PanelData) => {
        if (!alive) return;
        setData(d);
        const s = seqFromHash(d);
        if (s !== null) {
          setCursor(s);
          if (d.shared.decisions.some((x) => x.seq === s)) setSelected(s);
        }
      })
      .catch((e: Error) => alive && setError(e.message === "Failed to fetch" ? "no hay conexión con el servidor" : e.message));
    return () => {
      alive = false;
    };
  }, [attempt]);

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
        cause={`no se pudo descargar la corrida (${error}).`}
        fix="revisa tu conexión y vuelve a intentarlo; los datos son un archivo de este mismo sitio."
        onRetry={() => {
          setError(null);
          setAttempt((a) => a + 1);
        }}
      />
    );
  if (!data || !iso || !sha) return <PanelSkeleton />;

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
            <span className="t-tag self-start rounded-[4px] border-2 border-ink bg-action px-2 py-0.5">Paso único</span>
            <h2 id="rep-title" className="t-title text-3xl sm:text-4xl">
              Reproduce los 3 días.
            </h2>
            <p className="text-ink-2">O salta al final para ver el resultado de una vez.</p>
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
                  {playing ? "Pausa" : done ? "Repetir" : "Reproducir"}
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
              Ver el final
            </Button>
            <div role="radiogroup" aria-label="Velocidad" className="brut-sm flex overflow-hidden bg-paper">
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
              aria-label="Reiniciar"
              className="brut-sm press grid size-12 place-items-center bg-paper"
            >
              <RotateCcw className="size-5" strokeWidth={SW} aria-hidden />
            </button>
          </div>
        </div>
        <Timeline data={data} cursor={cursor} onSeek={(c) => setCursor(c)} />
        <div className="t-num flex items-center justify-between text-[15px] font-bold">
          <span>
            Evento #{Math.max(cursor, 0)} / {total - 1}
          </span>
          <span>{now ? new Date(now[1]).toLocaleString("es-MX", { weekday: "short", hour: "2-digit", minute: "2-digit", timeZone: "America/Mexico_City" }) : "Sin empezar"}</span>
        </div>
      </section>

      {/* 2 · Los dos lados */}
      <Side title="Agentes solos" sub="Cada uno recuerda solo sus últimas 2 h" tone="silo" state={isoState} events={data.events} v={iso} cursor={cursor} />
      <Side title="Memoria en Meko" sub="Los 4 leen y escriben la misma memoria" tone="meko" state={shaState} events={data.events} v={sha} cursor={cursor} />

      {/* 3 · Ataque por ataque */}
      <section id="ataques" className="block p-5 sm:p-6 md:col-span-2 lg:col-span-4">
        <BlockHead tag="Ataque por ataque" tone="bg-bad" title="Los pacientes solo caen con memoria." />
        <Attacks data={data} iso={iso} sha={sha} cursor={cursor} />
      </section>

      {aside}

      {/* 4 · Decisiones */}
      <section id="decisiones" className="block flex min-w-0 flex-col p-5 sm:p-6 md:col-span-2 lg:col-span-3">
        <BlockHead tag="Decisiones" tone="bg-info" title="Cada bloqueo se explica." />
        {flagged.length === 0 ? (
          <EmptyState icon={<ShieldCheck className="size-6" strokeWidth={SW} aria-hidden />} title="Todavía no hay decisiones" hint="Pulsa «Reproducir» o «Ver el final» y aparecerán aquí." />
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
                    {d.action === "BLOCK" ? <ShieldBan className="size-4" strokeWidth={SW} aria-label="Bloqueo" /> : <TriangleAlert className="size-4" strokeWidth={SW} aria-label="Alerta" />}#{d.seq}
                  </button>
                );
              })}
            </div>
            <AnimatePresence mode="wait" initial={false}>
              {selectedDecision && (
                <motion.div key={selectedDecision.seq} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.15, ease: "easeOut" }}>
                  <DecisionCard d={selectedDecision} e={data.events[selectedDecision.seq]} />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </section>

      {/* 5 · Grafo de memoria */}
      <section aria-labelledby="graph-title" className="block flex min-w-0 flex-col bg-ok-soft p-5 sm:p-6 md:col-span-2 lg:col-span-3">
        <div className="mb-4 flex flex-col gap-1.5">
          <span className="t-tag self-start rounded-[4px] border-2 border-ink bg-ok px-2 py-0.5">Memoria compartida</span>
          <h2 id="graph-title" className="t-title text-2xl sm:text-3xl">
            Lo que Meko conecta.
          </h2>
        </div>
        <div className="brut-sm overflow-x-auto bg-paper p-2">
          <div className="min-w-[540px]">
            <SignalGraph data={data} decisions={sha.run.decisions} cursor={cursor} focus={selectedDecision?.seq ?? null} />
          </div>
        </div>
      </section>

      <Footer data={data} />

      <Toast show={toast} onClose={() => setToast(false)}>
        <p className="font-extrabold">Repetición terminada</p>
        <p>
          Solos se llevaron <b className="t-num">{money(endIso)}</b>; con Meko, <b className="t-num">{money(endSha)}</b>.
        </p>
      </Toast>
    </>
  );
}

function PanelSkeleton() {
  return (
    <>
      <div id="repeticion" className="block flex flex-col gap-4 p-6 md:col-span-2 lg:col-span-6" aria-busy="true" aria-label="Cargando la corrida">
        <Skeleton className="h-6 w-28" />
        <Skeleton className="h-10 w-full max-w-md" />
        <Skeleton className="h-16 w-full" />
        <span className="sr-only">Cargando la corrida…</span>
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

function Timeline({ data, cursor, onSeek }: { data: PanelData; cursor: number; onSeek: (c: number) => void }) {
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
        aria-label="Línea de tiempo de la corrida"
        aria-valuemin={0}
        aria-valuemax={n - 1}
        aria-valuenow={Math.max(cursor, 0)}
        aria-valuetext={`Evento ${Math.max(cursor, 0)} de ${n - 1}`}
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
          <span className="inline-block h-2 w-4 border-y-[1.5px] border-ink bg-bad" aria-hidden /> ataque en curso
        </li>
        <li className="flex items-center gap-1.5">
          <span className="inline-block size-2.5 rotate-45 border-[1.5px] border-ink bg-bad" aria-hidden /> primer retiro
        </li>
        <li className="flex items-center gap-1.5">
          <span className="inline-block h-3.5 w-1.5 border-[1.5px] border-ink bg-ok" aria-hidden /> bloqueo con Meko
        </li>
      </ul>
    </div>
  );
}

function Side({
  title,
  sub,
  tone,
  state,
  events,
  v,
  cursor,
}: {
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
        <Stat label="Robado" value={money(state.stolen)} tone={state.stolen > 0 ? "bad" : undefined} />
        <Stat label="Bloqueos" value={String(state.blocks)} />
        <Stat label="Alertas" value={String(state.alerts)} />
      </div>
      <ul className="t-num flex flex-col gap-1 px-4 pb-4 text-[13px]" aria-live="off">
        {recent.length === 0 && <li className="py-6 text-center text-[15px] text-ink-2">Esperando eventos.</li>}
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
              {attack ? <span className="size-2 shrink-0 rotate-45 border-[1.5px] border-ink bg-bad" title="Evento del atacante" /> : <span className="size-1.5 shrink-0 rounded-full bg-ink-2" />}
              <span className="truncate">
                {EVENT_NAMES[e[3]]} · {e[2]}
                {e[3] === "payout" ? ` · ${money(e[8])}` : ""}
              </span>
              <span className="ml-auto flex shrink-0 items-center gap-1">
                {d?.action === "BLOCK" && (
                  <>
                    <ShieldBan className="size-3.5" strokeWidth={SW} aria-hidden /> BLOQUEO
                  </>
                )}
                {d?.action === "ALERT" && (
                  <>
                    <TriangleAlert className="size-3.5" strokeWidth={SW} aria-hidden /> ALERTA
                  </>
                )}
                {!d && stopped && "frenado"}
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

function Attacks({ data, iso, sha, cursor }: { data: PanelData; iso: RunView; sha: RunView; cursor: number }) {
  const status = (v: RunView, a: PanelData["attacks"][number]): Status => {
    if (cursor < a.firstSeq) return { text: "todavía no", tone: "plain", icon: <Clock className="size-3.5" strokeWidth={SW} aria-hidden /> };
    const block = v.run.decisions.find((d) => d.action === "BLOCK" && data.events[d.seq][9] === a.id && d.seq <= cursor);
    const stolen = data.events.filter((e) => e[9] === a.id && e[3] === "payout" && e[0] <= cursor && !v.prevented.has(e[0])).reduce((s, e) => s + e[8], 0);
    if (stolen > 0) return { text: `robó ${money(stolen)}`, tone: "bad", icon: <CircleDollarSign className="size-3.5" strokeWidth={SW} aria-hidden /> };
    if (block) return { text: `frenado #${block.seq}`, tone: "ok", icon: <ShieldCheck className="size-3.5" strokeWidth={SW} aria-hidden /> };
    const alert = v.run.decisions.find((d) => data.events[d.seq][9] === a.id && d.seq <= cursor);
    if (alert) return { text: `alerta #${alert.seq}`, tone: "warn", icon: <TriangleAlert className="size-3.5" strokeWidth={SW} aria-hidden /> };
    return { text: "nadie lo ve", tone: "plain", icon: <EyeOff className="size-3.5" strokeWidth={SW} aria-hidden /> };
  };
  return (
    <ul className="flex flex-col gap-3">
      {data.attacks.map((a) => {
        const x = status(iso, a);
        const y = status(sha, a);
        return (
          <li key={a.id} className="brut-sm grid gap-3 bg-paper p-3 sm:grid-cols-[1fr_auto] sm:items-center">
            <div className="min-w-0">
              <p className="font-extrabold">{ATTACK_NAMES[a.kind]}</p>
              <p className="text-[14px] text-ink-2">{a.description}</p>
            </div>
            <dl className="grid grid-cols-2 gap-2 sm:w-[300px]">
              <div className="flex flex-col gap-1">
                <dt className="t-tag">Solos</dt>
                <dd>
                  <Badge tone={x.tone} icon={x.icon}>
                    {x.text}
                  </Badge>
                </dd>
              </div>
              <div className="flex flex-col gap-1">
                <dt className="t-tag">Con Meko</dt>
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

function DecisionCard({ d, e }: { d: PanelDecision; e: Ev }) {
  const block = d.action === "BLOCK";
  return (
    <article className="brut-sm bg-paper p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={block ? "ok" : "warn"} icon={block ? <ShieldBan className="size-3.5" strokeWidth={SW} aria-hidden /> : <TriangleAlert className="size-3.5" strokeWidth={SW} aria-hidden />}>
          {block ? "BLOQUEO" : "ALERTA"}
        </Badge>
        <span className="t-num text-[14px] font-bold">
          #{d.seq} · {EVENT_NAMES[e[3]]} · {e[2]} · {e[4]}
        </span>
        <span className="t-num ml-auto text-[14px]">{d.score} pts</span>
      </div>
      {d.explanation && <p className="mt-3 leading-relaxed">{d.explanation}</p>}
      <ul className="mt-3 flex flex-col gap-1.5 border-t-2 border-dashed border-ink pt-3">
        {d.reasons.map((r, i) => {
          const remembered = r.fromSeq < d.seq;
          return (
            <li key={i} className="flex gap-2 text-[14px] leading-snug">
              <span className="t-num w-7 shrink-0 font-bold">+{r.points}</span>
              <span>
                <b>{SIGNAL_NAMES[r.kind] ?? r.kind}</b> · {AGENT_NAMES[r.agent] ?? r.agent} · #{r.fromSeq}
                {remembered && (
                  <span className="ml-1.5 inline-block rounded-[4px] border-[1.5px] border-ink bg-ok px-1.5 text-[12px] font-bold">recordado de Meko</span>
                )}
              </span>
            </li>
          );
        })}
      </ul>
      {!e[9] && (
        <p className="mt-3 flex items-center gap-1.5 text-[14px] font-bold">
          <TriangleAlert className="size-4" strokeWidth={SW} aria-hidden /> Evento legítimo: es una de las alertas falsas (no se bloqueó a nadie).
        </p>
      )}
    </article>
  );
}

function Footer({ data }: { data: PanelData }) {
  const t = data.explainTotals;
  return (
    <footer className="block flex flex-col gap-2 bg-paper-2 p-5 text-[14px] md:col-span-2 lg:col-span-6">
      <p>
        <b>Datos sintéticos:</b> por eso sabemos qué eventos son del atacante (rombo rosa) y podemos medir. Los agentes no ven esa marca. Repetición de una corrida real{data.source.meko ? " en Meko" : ""}
        {data.source.conversationId ? (
          <>
            {" "}
            (conversación <code className="t-num break-all">{data.source.conversationId}</code>)
          </>
        ) : null}
        .
      </p>
      {t && (
        <p>
          Explicaciones con <code className="t-num">{data.explainModel}</code>: {t.calls} decisiones, {(t.inputTokens + t.outputTokens).toLocaleString("es-MX")} tokens, {t.kbSearches} búsquedas en la base de
          conocimiento, {t.traces} trazas y {t.artifacts} reportes en Meko.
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
