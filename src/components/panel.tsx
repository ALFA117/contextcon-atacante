"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useAnimate, useInView } from "motion/react";
import { CircleDollarSign, Clock, EyeOff, Pause, Play, RotateCcw, ShieldBan, ShieldCheck, TriangleAlert, Waypoints } from "lucide-react";
import { AGENT_NAMES, ATTACK_NAMES, EVENT_NAMES, SIGNAL_NAMES, money, type Ev, type PanelData, type PanelDecision, type PanelRun } from "./panel-data";
import { SignalGraph } from "./signal-graph";
import { Button, EmptyState, ErrorState, Skeleton, Toast, press } from "./ui";

const SPEEDS = [
  { label: "1×", perSec: 12 },
  { label: "4×", perSec: 48 },
  { label: "15×", perSec: 180 },
];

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

/* Entrada por scroll: solo para lo que está bajo el pliegue al hidratar.
   Lo que el servidor manda siempre es visible. */
function Reveal({ children, className = "", id }: { children: ReactNode; className?: string; id?: string }) {
  const [scope, animate] = useAnimate<HTMLElement>();
  const inView = useInView(scope, { once: true, margin: "0px 0px -80px 0px" });
  const armed = useRef<boolean | null>(null);
  useEffect(() => {
    if (armed.current !== null || !scope.current) return;
    const below = scope.current.getBoundingClientRect().top > window.innerHeight;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    armed.current = below && !reduce;
    if (armed.current) animate(scope.current, { opacity: 0 }, { duration: 0 });
  }, [scope, animate]);
  useEffect(() => {
    if (inView && armed.current) animate(scope.current, { opacity: [0, 1], y: [24, 0] }, { duration: 0.5, ease: [0.16, 1, 0.3, 1] });
  }, [inView, animate, scope]);
  return (
    <section id={id} ref={scope} className={className}>
      {children}
    </section>
  );
}

function SectionHead({ eyebrow, title, hint }: { eyebrow: string; title: string; hint: string }) {
  return (
    <div className="mb-5 flex flex-col gap-2">
      <p className="t-eyebrow">{eyebrow}</p>
      <h2 className="t-title text-3xl sm:text-4xl">{title}</h2>
      <p className="max-w-2xl text-ink-2">{hint}</p>
    </div>
  );
}

export function Panel() {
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
      .then((d: PanelData) => alive && setData(d))
      .catch((e: Error) => alive && setError(e.message === "Failed to fetch" ? "no hay conexión con el servidor" : e.message));
    return () => {
      alive = false;
    };
  }, [attempt]);

  const iso = useMemo(() => (data ? view(data.isolated) : null), [data]);
  const sha = useMemo(() => (data ? view(data.shared) : null), [data]);
  const total = data?.events.length ?? 0;
  const done = cursor >= total - 1 && total > 0;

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
    const onPlay = () => {
      if (done) setCursor(-1);
      setPlaying(true);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mou:play", onPlay);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mou:play", onPlay);
    };
  }, [toggle, done]);

  const shell = "mx-auto flex w-full max-w-7xl flex-col gap-16 px-4 pb-16 sm:px-6";

  if (error)
    return (
      <div className={shell} id="repeticion">
        <ErrorState
          cause={`no se pudo descargar la corrida (${error}).`}
          fix="revisa tu conexión y vuelve a intentarlo; los datos son un archivo estático de este mismo sitio."
          onRetry={() => {
            setError(null);
            setAttempt((a) => a + 1);
          }}
        />
      </div>
    );
  if (!data || !iso || !sha) return <PanelSkeleton />;

  const now = cursor >= 0 ? data.events[cursor] : null;
  const isoState = stateAt(data.events, iso, cursor);
  const shaState = stateAt(data.events, sha, cursor);
  const flagged = sha.run.decisions.filter((d) => d.seq <= cursor).reverse();
  const selectedDecision = selected !== null ? (sha.bySeq.get(selected) ?? null) : (flagged[0] ?? null);
  const endIso = stateAt(data.events, iso, total - 1).stolen;
  const endSha = stateAt(data.events, sha, total - 1).stolen;

  return (
    <div className={shell}>
      <section id="repeticion" aria-labelledby="rep-title" className="flex flex-col gap-5">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex flex-col gap-2">
            <p className="t-eyebrow">La repetición</p>
            <h2 id="rep-title" className="t-title text-3xl sm:text-4xl">
              Mismos agentes, misma corrida. Solo cambia la memoria.
            </h2>
            <p className="max-w-2xl text-ink-2">
              A la izquierda cada agente recuerda solo sus últimas 2 horas. A la derecha comparten lo que ven en Meko. Pulsa reproducir o haz clic en la línea de tiempo.
            </p>
          </div>
          <Controls
            playing={playing}
            done={done}
            speed={speed}
            onToggle={toggle}
            onSpeed={setSpeed}
            onReset={() => {
              setPlaying(false);
              setCursor(-1);
              setSelected(null);
            }}
          />
        </div>

        <Timeline data={data} cursor={cursor} onSeek={(c) => setCursor(c)} />

        <div className="flex items-center justify-between text-sm text-ink-3">
          <span className="t-num">
            Evento <span className="text-ink">#{Math.max(cursor, 0)}</span> de {total - 1}
          </span>
          <span className="t-num">
            {now ? new Date(now[1]).toLocaleString("es-MX", { weekday: "short", hour: "2-digit", minute: "2-digit", timeZone: "America/Mexico_City" }) : "Sin empezar"}
          </span>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <Side title="Agentes en silo" sub="Cada uno con 2 h de memoria propia" tone="silo" state={isoState} events={data.events} v={iso} cursor={cursor} />
          <Side title="Memoria compartida en Meko" sub="Todos leen y escriben la misma memoria" tone="meko" state={shaState} events={data.events} v={sha} cursor={cursor} />
        </div>
      </section>

      <Reveal id="ataques" className="flex flex-col">
        <SectionHead eyebrow="Ataque por ataque" title="Los fáciles caen en ambos lados. Los pacientes, solo con memoria." hint="Cinco ataques escondidos entre el tráfico normal. El estado se actualiza mientras avanza la repetición." />
        <Attacks data={data} iso={iso} sha={sha} cursor={cursor} />
      </Reveal>

      <Reveal id="decisiones" className="flex flex-col">
        <SectionHead
          eyebrow="Decisiones del Investigador"
          title="Cada bloqueo se explica solo."
          hint="Las conexiones que arma la memoria compartida y la explicación de cada alerta y bloqueo, con las señales que la sostienen."
        />
        <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
          <div className="card min-w-0 p-4 sm:p-5">
            <h3 className="t-title text-lg">Lo que recuerda la memoria compartida</h3>
            <p className="mb-3 text-sm text-ink-3">Subredes, IPs, aparatos y cuentas que se conectan a través de las señales de los agentes.</p>
            <div className="-mx-1 overflow-x-auto px-1">
              <div className="min-w-[540px]">
                <SignalGraph data={data} decisions={sha.run.decisions} cursor={cursor} focus={selectedDecision?.seq ?? null} />
              </div>
            </div>
          </div>
          <div className="card flex min-w-0 flex-col p-4 sm:p-5">
            <h3 className="t-title text-lg">Alertas y bloqueos</h3>
            <p className="mb-3 text-sm text-ink-3">Elige una decisión para ver por qué se tomó.</p>
            {flagged.length === 0 ? (
              <EmptyState icon={<ShieldCheck className="size-5" aria-hidden />} title="Todavía no hay decisiones" hint="Pulsa «Reproducir» arriba: cada alerta y bloqueo aparecerá aquí." />
            ) : (
              <div className="flex flex-col gap-3">
                <div className="flex max-h-[148px] flex-wrap gap-2 overflow-y-auto p-0.5">
                  {flagged.map((d) => {
                    const on = selectedDecision?.seq === d.seq;
                    return (
                      <motion.button
                        key={d.seq}
                        onClick={() => setSelected(d.seq)}
                        whileTap={{ scale: 0.96 }}
                        transition={press}
                        aria-pressed={on}
                        className={`relative flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-sm t-num transition-colors ${on ? "border-accent text-ink" : "border-line text-ink-2 hover:border-line-strong"}`}
                      >
                        {on && <motion.span layoutId="decision-pill" className="absolute inset-0 rounded-full bg-accent/12" transition={{ type: "spring", stiffness: 380, damping: 30 }} />}
                        {d.action === "BLOCK" ? <ShieldBan className="relative size-4 text-accent" aria-label="Bloqueo" /> : <TriangleAlert className="relative size-4 text-warn" aria-label="Alerta" />}
                        <span className="relative">#{d.seq}</span>
                      </motion.button>
                    );
                  })}
                </div>
                <AnimatePresence mode="wait" initial={false}>
                  {selectedDecision && (
                    <motion.div
                      key={selectedDecision.seq}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                    >
                      <DecisionCard d={selectedDecision} e={data.events[selectedDecision.seq]} />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}
          </div>
        </div>
      </Reveal>

      <Footer data={data} />

      <Toast show={toast} onClose={() => setToast(false)}>
        <p className="font-semibold text-ink">Repetición terminada</p>
        <p className="text-ink-2">
          En silo se llevaron <b className="text-danger">{money(endIso)}</b>; con Meko, <b className="text-accent">{money(endSha)}</b>.
        </p>
      </Toast>
    </div>
  );
}

function PanelSkeleton() {
  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 pb-16 sm:px-6" id="repeticion" aria-busy="true" aria-label="Cargando la corrida">
      <div className="flex flex-col gap-3">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-9 w-full max-w-xl" />
        <Skeleton className="h-5 w-full max-w-2xl" />
      </div>
      <Skeleton className="h-14 w-full rounded-xl" />
      <div className="grid gap-4 lg:grid-cols-2">
        {[0, 1].map((k) => (
          <div key={k} className="card flex flex-col gap-3 p-4">
            <Skeleton className="h-5 w-48" />
            <div className="grid grid-cols-3 gap-2">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-16" />
              ))}
            </div>
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-7" />
            ))}
          </div>
        ))}
      </div>
      <span className="sr-only">Cargando la corrida…</span>
    </div>
  );
}

function Controls(props: { playing: boolean; done: boolean; speed: number; onToggle: () => void; onSpeed: (i: number) => void; onReset: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        variant="primary"
        onClick={props.onToggle}
        className="min-w-[150px]"
        icon={props.playing ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.span key={props.playing ? "p" : props.done ? "r" : "s"} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.15 }}>
            {props.playing ? "Pausa" : props.done ? "Repetir" : "Reproducir"}
          </motion.span>
        </AnimatePresence>
      </Button>
      <div role="radiogroup" aria-label="Velocidad" className="flex rounded-full border border-line p-0.5">
        {SPEEDS.map((s, i) => (
          <button
            key={s.label}
            role="radio"
            aria-checked={props.speed === i}
            onClick={() => props.onSpeed(i)}
            className={`t-num relative min-h-10 min-w-11 cursor-pointer rounded-full px-3 text-sm transition-colors ${props.speed === i ? "text-ink" : "text-ink-3 hover:text-ink"}`}
          >
            {props.speed === i && <motion.span layoutId="speed-pill" className="absolute inset-0 rounded-full bg-surface-2 ring-1 ring-line-strong" transition={{ type: "spring", stiffness: 400, damping: 30 }} />}
            <span className="relative">{s.label}</span>
          </button>
        ))}
      </div>
      <Button variant="ghost" onClick={props.onReset} icon={<RotateCcw className="size-4" aria-hidden />} className="px-4">
        Reiniciar
      </Button>
    </div>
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
        className="card relative h-14 cursor-pointer touch-none overflow-hidden !rounded-xl"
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
        <div className="absolute inset-y-0 left-0 origin-left bg-accent/10" style={{ width: "100%", transform: `scaleX(${Math.max(cursor, 0) / (n - 1)})` }} />
        {data.attacks.map((a) => (
          <div key={a.id} className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-danger/50" style={{ left: pct(a.firstSeq), width: pct((a.damageSeq ?? a.firstSeq) - a.firstSeq), minWidth: 4 }} />
        ))}
        {data.shared.decisions
          .filter((d) => d.action === "BLOCK")
          .map((d) => (
            <div key={d.seq} className="absolute top-1.5 h-3 w-0.5 rounded-full bg-accent" style={{ left: pct(d.seq) }} />
          ))}
        {data.attacks.map((a) =>
          a.damageSeq !== null ? <div key={`d-${a.id}`} className="absolute bottom-1.5 size-2 -translate-x-1/2 rotate-45 bg-danger" style={{ left: pct(a.damageSeq) }} /> : null,
        )}
        <div className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-ink shadow-[0_0_10px_var(--ink)]" style={{ left: pct(Math.max(cursor, 0)) }} />
      </div>
      <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-ink-3">
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-1 w-4 rounded-full bg-danger/60" aria-hidden /> ataque en curso
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block size-2 rotate-45 bg-danger" aria-hidden /> primer retiro
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-3 w-0.5 rounded-full bg-accent" aria-hidden /> bloqueo con Meko
        </span>
      </div>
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
  const recent = events.slice(Math.max(0, cursor - 9), cursor + 1).reverse();
  const [flash, setFlash] = useState(0);
  const prev = useRef(state.stolen);
  useEffect(() => {
    if (state.stolen > prev.current) setFlash((f) => f + 1);
    prev.current = state.stolen;
  }, [state.stolen]);
  const meko = tone === "meko";

  return (
    <section aria-label={title} className={`card relative min-w-0 overflow-hidden p-4 sm:p-5 ${meko ? "border-[color-mix(in_srgb,var(--accent)_38%,transparent)]" : ""}`}>
      <AnimatePresence>
        {flash > 0 && (
          <motion.span
            key={flash}
            aria-hidden
            className="pointer-events-none absolute inset-0 rounded-[inherit] bg-danger/12 ring-2 ring-inset ring-danger"
            initial={{ opacity: 1 }}
            animate={{ opacity: 0 }}
            transition={{ duration: 0.9, ease: "easeOut" }}
          />
        )}
      </AnimatePresence>
      <div className="flex items-start gap-3">
        <span className={`grid size-10 shrink-0 place-items-center rounded-xl border ${meko ? "border-accent/40 text-accent" : "border-line text-ink-3"}`}>
          {meko ? <Waypoints className="size-5" aria-hidden /> : <EyeOff className="size-5" aria-hidden />}
        </span>
        <div>
          <h3 className={`t-title text-lg ${meko ? "text-accent" : "text-ink"}`}>{title}</h3>
          <p className="text-sm text-ink-3">{sub}</p>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2">
        <Stat label="Robado" value={money(state.stolen)} danger={state.stolen > 0} />
        <Stat label="Bloqueos" value={String(state.blocks)} />
        <Stat label="Alertas" value={String(state.alerts)} />
      </div>
      <ul className="t-num mt-4 flex flex-col gap-1 text-xs" aria-live="off">
        {recent.length === 0 && <li className="py-8 text-center text-sm text-ink-3">Esperando eventos. Pulsa «Reproducir».</li>}
        {recent.map((e) => {
          const d = v.bySeq.get(e[0]);
          const stopped = v.prevented.has(e[0]);
          const attack = e[9];
          return (
            <li
              key={e[0]}
              className={`flex min-h-7 items-center gap-2 rounded-lg px-2 ${
                d?.action === "BLOCK" ? "bg-accent/12 text-ink" : d?.action === "ALERT" ? "bg-warn/12 text-ink" : stopped ? "text-ink-3 line-through" : attack ? "bg-danger/10 text-ink" : "text-ink-3"
              }`}
            >
              <span className="w-12 shrink-0 text-ink-3">#{e[0]}</span>
              {attack ? <span className="size-2 shrink-0 rotate-45 bg-danger" title="Evento del atacante" /> : <span className="size-1.5 shrink-0 rounded-full bg-ink-3/50" />}
              <span className="truncate">
                {EVENT_NAMES[e[3]]} · {e[2]} · {e[4]}
                {e[3] === "payout" ? ` · ${money(e[8])}` : ""}
              </span>
              <span className="ml-auto flex shrink-0 items-center gap-1 font-semibold">
                {d?.action === "BLOCK" && (
                  <>
                    <ShieldBan className="size-3.5 text-accent" aria-hidden /> BLOQUEO
                  </>
                )}
                {d?.action === "ALERT" && (
                  <>
                    <TriangleAlert className="size-3.5 text-warn" aria-hidden /> ALERTA
                  </>
                )}
                {!d && stopped && <span className="font-normal">frenado</span>}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Stat({ label, value, danger }: { label: string; value: string; danger?: boolean }) {
  return (
    <div className="rounded-xl border border-line bg-surface-2/60 px-3 py-2.5">
      <p className="t-label">{label}</p>
      <motion.p
        key={value}
        initial={{ scale: danger ? 1.12 : 1 }}
        animate={{ scale: 1 }}
        transition={{ type: "spring", stiffness: 400, damping: 18 }}
        className={`t-num mt-0.5 origin-left text-xl sm:text-2xl ${danger ? "text-danger" : "text-ink"}`}
      >
        {value}
      </motion.p>
    </div>
  );
}

type Status = { text: string; tone: string; icon: ReactNode };

function Attacks({ data, iso, sha, cursor }: { data: PanelData; iso: RunView; sha: RunView; cursor: number }) {
  const status = (v: RunView, a: PanelData["attacks"][number]): Status => {
    if (cursor < a.firstSeq) return { text: "todavía no empieza", tone: "text-ink-3", icon: <Clock className="size-4" aria-hidden /> };
    const block = v.run.decisions.find((d) => d.action === "BLOCK" && data.events[d.seq][9] === a.id && d.seq <= cursor);
    const stolen = data.events.filter((e) => e[9] === a.id && e[3] === "payout" && e[0] <= cursor && !v.prevented.has(e[0])).reduce((s, e) => s + e[8], 0);
    if (stolen > 0) return { text: `robó ${money(stolen)}`, tone: "text-danger", icon: <CircleDollarSign className="size-4" aria-hidden /> };
    if (block) return { text: `frenado en #${block.seq}`, tone: "text-accent", icon: <ShieldCheck className="size-4" aria-hidden /> };
    const alert = v.run.decisions.find((d) => data.events[d.seq][9] === a.id && d.seq <= cursor);
    if (alert) return { text: `alerta en #${alert.seq}`, tone: "text-warn", icon: <TriangleAlert className="size-4" aria-hidden /> };
    return { text: "en curso, nadie lo ve", tone: "text-ink-2", icon: <EyeOff className="size-4" aria-hidden /> };
  };
  const cell = (s: Status) => (
    <span className={`t-num flex items-center gap-1.5 text-sm ${s.tone}`}>
      {s.icon}
      {s.text}
    </span>
  );
  return (
    <>
      {/* Celular: tarjetas apiladas en vez de una tabla con scroll horizontal */}
      <ul className="flex flex-col gap-3 md:hidden">
        {data.attacks.map((a) => (
          <li key={a.id} className="card p-4">
            <p className="font-semibold text-ink">{ATTACK_NAMES[a.kind]}</p>
            <p className="mt-1 text-sm text-ink-3">{a.description}</p>
            <dl className="mt-3 grid grid-cols-2 gap-3 border-t border-line pt-3">
              <div>
                <dt className="t-label mb-1">En silo</dt>
                <dd>{cell(status(iso, a))}</dd>
              </div>
              <div>
                <dt className="t-label mb-1 !text-accent">Con Meko</dt>
                <dd>{cell(status(sha, a))}</dd>
              </div>
            </dl>
          </li>
        ))}
      </ul>
      <div className="card hidden overflow-hidden md:block">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-line">
              <th className="t-label px-5 py-3 font-medium">Ataque escondido</th>
              <th className="t-label w-[24%] px-5 py-3 font-medium">Agentes en silo</th>
              <th className="t-label w-[24%] px-5 py-3 font-medium !text-accent">Con Meko</th>
            </tr>
          </thead>
          <tbody>
            {data.attacks.map((a) => (
              <tr key={a.id} className="border-t border-line transition-colors first:border-t-0 hover:bg-surface-2/50">
                <td className="px-5 py-3.5">
                  <p className="font-medium text-ink">{ATTACK_NAMES[a.kind]}</p>
                  <p className="text-sm text-ink-3">{a.description}</p>
                </td>
                <td className="px-5 py-3.5">{cell(status(iso, a))}</td>
                <td className="px-5 py-3.5">{cell(status(sha, a))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function DecisionCard({ d, e }: { d: PanelDecision; e: Ev }) {
  const block = d.action === "BLOCK";
  return (
    <article className="rounded-xl border border-line bg-surface-2/60 p-4">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className={`t-num flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold ${block ? "bg-accent text-on-accent" : "bg-warn text-on-warn"}`}>
          {block ? <ShieldBan className="size-3.5" aria-hidden /> : <TriangleAlert className="size-3.5" aria-hidden />}
          {block ? "BLOQUEO" : "ALERTA"}
        </span>
        <span className="t-num text-ink-2">
          #{d.seq} · {EVENT_NAMES[e[3]]} · {e[2]} · {e[4]}
        </span>
        <span className="t-num ml-auto text-ink-3">{d.score} puntos</span>
      </div>
      {d.explanation && <p className="mt-3 leading-relaxed text-ink">{d.explanation}</p>}
      <ul className="mt-3 flex flex-col gap-2">
        {d.reasons.map((r, i) => {
          const remembered = r.fromSeq < d.seq;
          return (
            <li key={i} className="flex gap-2 text-sm leading-snug">
              <span className="t-num w-7 shrink-0 text-accent">+{r.points}</span>
              <span className="text-ink-3">
                <span className="text-ink">{SIGNAL_NAMES[r.kind] ?? r.kind}</span> · {AGENT_NAMES[r.agent] ?? r.agent} · evento #{r.fromSeq}
                {remembered && <span className="ml-1.5 inline-block rounded-md bg-accent/12 px-1.5 text-xs text-accent">recordado de Meko</span>}
              </span>
            </li>
          );
        })}
      </ul>
      {!e[9] && <p className="mt-3 text-sm text-warn">Este evento era legítimo: es una de las alertas falsas (no se bloqueó a nadie).</p>}
    </article>
  );
}

function Footer({ data }: { data: PanelData }) {
  const t = data.explainTotals;
  return (
    <footer className="flex flex-col gap-2 border-t border-line pt-6 text-sm leading-relaxed text-ink-3">
      <p>
        Repetición de una corrida real{data.source.meko ? " en Meko" : ""}
        {data.source.conversationId ? (
          <>
            {" "}
            (conversación <code className="t-num break-all text-ink-2">{data.source.conversationId}</code>)
          </>
        ) : null}
        . Los datos son sintéticos: por eso sabemos qué eventos son del atacante (rombo rojo) y podemos medir. Los agentes no ven esa marca.
      </p>
      {t && (
        <p>
          Explicaciones con <code className="t-num text-ink-2">{data.explainModel}</code>: {t.calls} decisiones, {(t.inputTokens + t.outputTokens).toLocaleString("es-MX")} tokens, {t.kbSearches}{" "}
          búsquedas en la base de conocimiento, {t.traces} trazas y {t.artifacts} reportes guardados en Meko.
        </p>
      )}
      <p>
        Código:{" "}
        <a className="inline-flex min-h-11 items-center text-ink-2 underline decoration-line-strong underline-offset-4 hover:text-accent" href="https://github.com/ALFA117/contextcon-atacante">
          github.com/ALFA117/contextcon-atacante
        </a>
      </p>
    </footer>
  );
}
