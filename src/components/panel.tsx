"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AGENT_NAMES,
  ATTACK_NAMES,
  EVENT_NAMES,
  SIGNAL_NAMES,
  money,
  type Ev,
  type PanelData,
  type PanelDecision,
  type PanelRun,
} from "./panel-data";
import { SignalGraph } from "./signal-graph";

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

export function Panel() {
  const [data, setData] = useState<PanelData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cursor, setCursor] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [selected, setSelected] = useState<number | null>(null);

  useEffect(() => {
    fetch("/panel-data.json")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((d: PanelData) => setData(d))
      .catch((e: Error) => setError(e.message));
  }, []);

  const iso = useMemo(() => (data ? view(data.isolated) : null), [data]);
  const sha = useMemo(() => (data ? view(data.shared) : null), [data]);
  const total = data?.events.length ?? 0;
  const done = cursor >= total - 1 && total > 0;

  // Reproducción con requestAnimationFrame: avanza tantos eventos como dicte la velocidad.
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
          if (next >= data.events.length - 1) setPlaying(false);
          return next;
        });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, speed, data]);

  const toggle = useCallback(() => {
    if (done) setCursor(-1);
    setPlaying((p) => !p);
  }, [done]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Space" && (e.target as HTMLElement).tagName !== "BUTTON") {
        e.preventDefault();
        toggle();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle]);

  if (error) return <Centered>No se pudieron cargar los datos del panel ({error}).</Centered>;
  if (!data || !iso || !sha) return <Centered>Cargando la corrida…</Centered>;

  const now = cursor >= 0 ? data.events[cursor] : null;
  const isoState = stateAt(data.events, iso, cursor);
  const shaState = stateAt(data.events, sha, cursor);
  const flagged = sha.run.decisions.filter((d) => d.seq <= cursor).reverse();
  const selectedDecision = selected !== null ? sha.bySeq.get(selected) ?? null : (flagged[0] ?? null);

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 py-6 sm:px-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.25em] text-emerald-400">ContextCon · Remember the Attacker</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">Mou Memory</h1>
          <p className="mt-2 max-w-2xl text-sm text-zinc-400">
            {total.toLocaleString("es-MX")} eventos de inicio de sesión con 5 ataques escondidos. Los mismos 4 agentes vigilan dos veces:{" "}
            <span className="text-zinc-200">a la izquierda cada agente vive en su silo</span>,{" "}
            <span className="text-emerald-300">a la derecha comparten memoria en Meko</span>.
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
      </header>

      <Timeline data={data} cursor={cursor} onSeek={(c) => setCursor(c)} />

      <div className="flex items-center justify-between font-mono text-xs text-zinc-500">
        <span>
          Evento <span className="text-zinc-200">#{Math.max(cursor, 0)}</span> de {total - 1}
        </span>
        <span>{now ? new Date(now[1]).toLocaleString("es-MX", { weekday: "short", hour: "2-digit", minute: "2-digit", timeZone: "America/Mexico_City" }) : "—"}</span>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Side title="Sin memoria compartida" tone="zinc" state={isoState} events={data.events} v={iso} cursor={cursor} />
        <Side title="Con memoria compartida en Meko" tone="emerald" state={shaState} events={data.events} v={sha} cursor={cursor} />
      </div>

      <Attacks data={data} iso={iso} sha={sha} cursor={cursor} />

      <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <section className="rounded-2xl border border-zinc-800 bg-zinc-950/60 p-4">
          <h2 className="text-sm font-semibold text-zinc-200">Lo que recuerda la memoria compartida</h2>
          <p className="mb-3 text-xs text-zinc-500">Subredes, IPs, aparatos y cuentas que se conectan a través de las señales de los agentes.</p>
          <SignalGraph data={data} decisions={sha.run.decisions} cursor={cursor} focus={selectedDecision?.seq ?? null} />
        </section>
        <section className="flex flex-col rounded-2xl border border-zinc-800 bg-zinc-950/60 p-4">
          <h2 className="text-sm font-semibold text-zinc-200">Decisiones del Investigador</h2>
          <p className="mb-3 text-xs text-zinc-500">Cada alerta y bloqueo, explicado con las señales y la guía de la base de conocimiento.</p>
          {flagged.length === 0 ? (
            <p className="m-auto py-10 text-sm text-zinc-600">Dale play: aquí aparecen las decisiones.</p>
          ) : (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap gap-1.5">
                {flagged.map((d) => (
                  <button
                    key={d.seq}
                    onClick={() => setSelected(d.seq)}
                    className={`rounded-md border px-2 py-1 font-mono text-[11px] transition ${
                      selectedDecision?.seq === d.seq ? "border-emerald-400 bg-emerald-400/10 text-emerald-200" : "border-zinc-800 text-zinc-400 hover:border-zinc-600"
                    }`}
                  >
                    {d.action === "BLOCK" ? "⛔" : "⚠️"} #{d.seq}
                  </button>
                ))}
              </div>
              {selectedDecision && <DecisionCard d={selectedDecision} e={data.events[selectedDecision.seq]} />}
            </div>
          )}
        </section>
      </div>

      <Footer data={data} />
    </div>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <div className="flex min-h-screen items-center justify-center text-sm text-zinc-400">{children}</div>;
}

function Controls(props: { playing: boolean; done: boolean; speed: number; onToggle: () => void; onSpeed: (i: number) => void; onReset: () => void }) {
  return (
    <div className="flex items-center gap-2">
      <button
        onClick={props.onToggle}
        className="whitespace-nowrap rounded-full bg-emerald-400 px-5 py-2 text-sm font-semibold text-zinc-950 shadow-[0_0_30px_-8px] shadow-emerald-400 transition hover:bg-emerald-300"
      >
        {props.playing ? "Pausa" : props.done ? "Repetir" : "▶ Reproducir"}
      </button>
      <div className="flex rounded-full border border-zinc-800 p-0.5">
        {SPEEDS.map((s, i) => (
          <button
            key={s.label}
            onClick={() => props.onSpeed(i)}
            className={`rounded-full px-3 py-1.5 font-mono text-xs transition ${props.speed === i ? "bg-zinc-800 text-zinc-100" : "text-zinc-500 hover:text-zinc-300"}`}
          >
            {s.label}
          </button>
        ))}
      </div>
      <button onClick={props.onReset} className="rounded-full border border-zinc-800 px-3 py-1.5 text-xs text-zinc-400 hover:text-zinc-200">
        Reiniciar
      </button>
    </div>
  );
}

function Timeline({ data, cursor, onSeek }: { data: PanelData; cursor: number; onSeek: (c: number) => void }) {
  const n = data.events.length;
  const pct = (seq: number) => `${(seq / (n - 1)) * 100}%`;
  return (
    <div
      className="relative mb-4 h-9 cursor-pointer rounded-lg border border-zinc-800 bg-zinc-950"
      onClick={(ev) => {
        const r = ev.currentTarget.getBoundingClientRect();
        onSeek(Math.round(((ev.clientX - r.left) / r.width) * (n - 1)));
      }}
      title="Haz clic para saltar a ese momento"
    >
      <div className="absolute inset-y-0 left-0 rounded-l-lg bg-emerald-400/10" style={{ width: pct(Math.max(cursor, 0)) }} />
      {data.attacks.map((a) => (
        <div key={a.id} className="absolute top-1/2 h-[3px] -translate-y-1/2 rounded bg-rose-500/40" style={{ left: pct(a.firstSeq), width: pct((a.damageSeq ?? a.firstSeq) - a.firstSeq), minWidth: 3 }} />
      ))}
      {data.shared.decisions
        .filter((d) => d.action === "BLOCK")
        .map((d) => (
          <div key={d.seq} className="absolute top-0 h-2 w-[2px] bg-emerald-400" style={{ left: pct(d.seq) }} />
        ))}
      {data.attacks.map((a) =>
        a.damageSeq !== null ? <div key={`d-${a.id}`} className="absolute bottom-0 h-2 w-[2px] bg-rose-400" style={{ left: pct(a.damageSeq) }} /> : null,
      )}
      <div className="absolute inset-y-0 w-[2px] bg-zinc-100" style={{ left: pct(Math.max(cursor, 0)) }} />
      <div className="pointer-events-none absolute -bottom-5 left-0 flex gap-4 font-mono text-[10px] text-zinc-500">
        <span>
          <span className="text-rose-400">▮</span> ataque en curso · <span className="text-rose-400">|</span> primer retiro
        </span>
        <span>
          <span className="text-emerald-400">|</span> bloqueo con Meko
        </span>
      </div>
    </div>
  );
}

function Side({
  title,
  tone,
  state,
  events,
  v,
  cursor,
}: {
  title: string;
  tone: "zinc" | "emerald";
  state: { stolen: number; blocks: number; alerts: number };
  events: Ev[];
  v: RunView;
  cursor: number;
}) {
  const recent = events.slice(Math.max(0, cursor - 9), cursor + 1).reverse();
  const accent = tone === "emerald" ? "text-emerald-300" : "text-zinc-300";
  const [flash, setFlash] = useState(false);
  const prev = useRef(state.stolen);
  useEffect(() => {
    if (state.stolen > prev.current) {
      setFlash(true);
      const t = setTimeout(() => setFlash(false), 700);
      prev.current = state.stolen;
      return () => clearTimeout(t);
    }
    prev.current = state.stolen;
  }, [state.stolen]);

  return (
    <section className={`rounded-2xl border p-4 transition-colors ${tone === "emerald" ? "border-emerald-500/30 bg-emerald-500/[0.03]" : "border-zinc-800 bg-zinc-950/60"} ${flash ? "!border-rose-500 !bg-rose-500/10" : ""}`}>
      <h2 className={`text-sm font-semibold ${accent}`}>{title}</h2>
      <div className="mt-3 grid grid-cols-3 gap-2">
        <Stat label="Dinero robado" value={money(state.stolen)} danger={state.stolen > 0} />
        <Stat label="Bloqueos" value={String(state.blocks)} />
        <Stat label="Alertas" value={String(state.alerts)} />
      </div>
      <ul className="mt-3 flex flex-col gap-1 font-mono text-[11px]" aria-live="off">
        {recent.length === 0 && <li className="py-6 text-center text-zinc-600">Esperando eventos…</li>}
        {recent.map((e) => {
          const d = v.bySeq.get(e[0]);
          const stopped = v.prevented.has(e[0]);
          const attack = e[9];
          return (
            <li
              key={e[0]}
              className={`flex items-center gap-2 rounded-md px-2 py-1 ${
                d?.action === "BLOCK" ? "bg-emerald-400/10 text-emerald-200" : d?.action === "ALERT" ? "bg-amber-400/10 text-amber-200" : stopped ? "text-zinc-600 line-through" : attack ? "bg-rose-500/10 text-rose-200" : "text-zinc-500"
              }`}
            >
              <span className="w-12 shrink-0 text-zinc-600">#{e[0]}</span>
              <span className={`size-1.5 shrink-0 rounded-full ${attack ? "bg-rose-400" : "bg-zinc-700"}`} />
              <span className="truncate">
                {EVENT_NAMES[e[3]]} · {e[2]} · {e[4]}
                {e[3] === "payout" ? ` · ${money(e[8])}` : ""}
              </span>
              <span className="ml-auto shrink-0">{d?.action === "BLOCK" ? "⛔ BLOQUEO" : d?.action === "ALERT" ? "⚠️ ALERTA" : stopped ? "frenado" : ""}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Stat({ label, value, danger }: { label: string; value: string; danger?: boolean }) {
  return (
    <div className="rounded-xl border border-zinc-800/80 bg-black/30 px-3 py-2">
      <p className="text-[10px] uppercase tracking-wider text-zinc-500">{label}</p>
      <p className={`font-mono text-lg tabular-nums ${danger ? "text-rose-400" : "text-zinc-100"}`}>{value}</p>
    </div>
  );
}

function Attacks({ data, iso, sha, cursor }: { data: PanelData; iso: RunView; sha: RunView; cursor: number }) {
  const status = (v: RunView, a: PanelData["attacks"][number]) => {
    if (cursor < a.firstSeq) return { text: "todavía no empieza", tone: "text-zinc-600" };
    const block = v.run.decisions.find((d) => d.action === "BLOCK" && data.events[d.seq][9] === a.id && d.seq <= cursor);
    const stolen = data.events
      .filter((e) => e[9] === a.id && e[3] === "payout" && e[0] <= cursor && !v.prevented.has(e[0]))
      .reduce((s, e) => s + e[8], 0);
    if (stolen > 0) return { text: `robó ${money(stolen)}`, tone: "text-rose-400" };
    if (block) return { text: `frenado en #${block.seq}`, tone: "text-emerald-300" };
    const alert = v.run.decisions.find((d) => data.events[d.seq][9] === a.id && d.seq <= cursor);
    if (alert) return { text: `alerta en #${alert.seq}`, tone: "text-amber-300" };
    return { text: "en curso, nadie lo ve", tone: "text-zinc-400" };
  };
  return (
    <section className="overflow-x-auto rounded-2xl border border-zinc-800 bg-zinc-950/60">
      <table className="w-full min-w-[560px] text-left text-xs">
        <thead className="text-[10px] uppercase tracking-wider text-zinc-500">
          <tr>
            <th className="px-4 py-2 font-medium">Ataque escondido</th>
            <th className="px-4 py-2 font-medium">Sin memoria compartida</th>
            <th className="px-4 py-2 font-medium text-emerald-400/80">Con Meko</th>
          </tr>
        </thead>
        <tbody>
          {data.attacks.map((a) => {
            const x = status(iso, a);
            const y = status(sha, a);
            return (
              <tr key={a.id} className="border-t border-zinc-900">
                <td className="px-4 py-2">
                  <p className="text-zinc-200">{ATTACK_NAMES[a.kind]}</p>
                  <p className="text-[11px] text-zinc-500">{a.description}</p>
                </td>
                <td className={`px-4 py-2 font-mono ${x.tone}`}>{x.text}</td>
                <td className={`px-4 py-2 font-mono ${y.tone}`}>{y.text}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

function DecisionCard({ d, e }: { d: PanelDecision; e: Ev }) {
  return (
    <article className="rounded-xl border border-zinc-800 bg-black/30 p-3">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className={`rounded px-1.5 py-0.5 font-mono font-semibold ${d.action === "BLOCK" ? "bg-emerald-400 text-zinc-950" : "bg-amber-400 text-zinc-950"}`}>
          {d.action === "BLOCK" ? "BLOQUEO" : "ALERTA"}
        </span>
        <span className="font-mono text-zinc-400">
          #{d.seq} · {EVENT_NAMES[e[3]]} · {e[2]} · {e[4]}
        </span>
        <span className="ml-auto font-mono text-zinc-500">{d.score} puntos</span>
      </div>
      {d.explanation && <p className="mt-3 text-sm leading-relaxed text-zinc-200">{d.explanation}</p>}
      <ul className="mt-3 flex flex-col gap-1.5">
        {d.reasons.map((r, i) => {
          const remembered = r.fromSeq < d.seq;
          return (
            <li key={i} className="flex gap-2 text-[11px] leading-snug">
              <span className="w-6 shrink-0 font-mono text-emerald-300">+{r.points}</span>
              <span className="text-zinc-400">
                <span className="text-zinc-200">{SIGNAL_NAMES[r.kind] ?? r.kind}</span> · {AGENT_NAMES[r.agent] ?? r.agent} · evento #{r.fromSeq}
                {remembered && <span className="ml-1 rounded bg-emerald-400/10 px-1 text-emerald-300">recordado de Meko</span>}
              </span>
            </li>
          );
        })}
      </ul>
      {!e[9] && <p className="mt-3 text-[11px] text-amber-300/80">Este evento era legítimo: es una de las alertas falsas (no se bloqueó a nadie).</p>}
    </article>
  );
}

function Footer({ data }: { data: PanelData }) {
  const t = data.explainTotals;
  return (
    <footer className="mt-2 border-t border-zinc-900 pt-4 text-[11px] leading-relaxed text-zinc-500">
      <p>
        Repetición de una corrida real{data.source.meko ? " en Meko" : ""}
        {data.source.conversationId ? (
          <>
            {" "}(conversación <code className="text-zinc-400">{data.source.conversationId}</code>)
          </>
        ) : null}
        . Los datos son sintéticos: por eso sabemos qué eventos son del atacante (punto rojo) y podemos medir. Los agentes no ven esa marca.
      </p>
      {t && (
        <p className="mt-1">
          Explicaciones con <code className="text-zinc-400">{data.explainModel}</code>: {t.calls} decisiones, {(t.inputTokens + t.outputTokens).toLocaleString("es-MX")} tokens, {t.kbSearches} búsquedas
          en la base de conocimiento, {t.traces} trazas y {t.artifacts} reportes guardados en Meko.
        </p>
      )}
      <p className="mt-1">
        Código: <a className="text-zinc-300 underline-offset-2 hover:underline" href="https://github.com/ALFA117/contextcon-atacante">github.com/ALFA117/contextcon-atacante</a>
      </p>
    </footer>
  );
}
