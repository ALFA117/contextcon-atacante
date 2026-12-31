"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { motion } from "motion/react";
import { Check, Lock, Pause, Play, ShieldCheck, ShieldX, TriangleAlert, Undo2 } from "lucide-react";
import { HOME } from "@/lib/home-i18n";
import { CENTRO_PATH, DICT, forRun, type Dict, type Lang } from "@/lib/i18n";
import { Swatch } from "./accounts-board";
import { allowedOf, verdictOf } from "./decision-data";
import { Attacks } from "./panel-attacks";
import { cardSeq, DecisionCard, type Card } from "./panel-decision";
import { Side } from "./panel-side";
import { Timeline } from "./panel-timeline";
import { SignalGraph } from "./signal-graph";
import { SkeletonSweep } from "./motion/skeleton-sweep";
import { Footer, PanelSkeleton, SkeletonShape } from "./panel-footer";
import { money, type PanelData } from "./panel-data";
import { SW, isPanelData, seqFromHash, stateAt, view, when } from "./panel-state";
import { Button, Digits, EmptyState, ErrorState, Segmented, Switch, Toast } from "./ui";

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

/** Secciones que se pintan cuando llega la corrida: al cargar, el navegador todavía no puede desplazarse a ellas. */
const LATE_SECTIONS = /^#(repeticion|ataques|decisiones|semana-2|semillas|intenta|revisa)$/;

type Action = "BLOCK" | "ALERT" | "ALLOW";

function ActionIcon({ t, action, attacker }: { t: Dict; action: Action; attacker: boolean }) {
  const cls = "size-5 shrink-0";
  if (action === "BLOCK") return <Lock className={`${cls} text-brand`} strokeWidth={SW} aria-label={t.decisions.block} />;
  if (action === "ALERT") return <TriangleAlert className={`${cls} text-warn`} strokeWidth={SW} aria-label={t.decisions.alert} />;
  // Una permitida que era un paso del atacante lleva el punto rojo de «Paso del atacante», no el visto de un cliente normal.
  if (attacker)
    return (
      <span role="img" aria-label={t.decisions.allowedAttacker} className={`${cls} grid place-items-center`}>
        <span className="size-2.5 rounded-full bg-bad" />
      </span>
    );
  return <Check className={`${cls} text-ink-2`} strokeWidth={SW} aria-label={t.decisions.allowed} />;
}

/** Lleva la lista de decisiones (que tiene scroll propio) hasta la elegida, sin mover la página. */
function revealPressed() {
  const list = document.getElementById("lista-decisiones");
  const btn = list?.querySelector<HTMLElement>('[aria-pressed="true"]');
  if (!list || !btn) return;
  list.scrollTop = btn.offsetTop - (list.clientHeight - btn.offsetHeight) / 2;
  list.scrollLeft = btn.offsetLeft - (list.clientWidth - btn.offsetWidth) / 2;
}

/* La repetición y todo lo que depende de ella: una idea por sección. */
export function Panel({ after, lang = "es" }: { after?: ReactNode; lang?: Lang }) {
  const base = DICT[lang];
  const [data, setData] = useState<PanelData | null>(null);
  const t = useMemo(() => forRun(base, data?.source.meko ?? true), [base, data]);
  // La última pasada del esqueleto: solo si la carga tardó y la sección está a la vista. Desde caché, el contenido entra directo.
  const [sweep, setSweep] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [cursor, setCursor] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [selected, setSelected] = useState<number | null>(null);
  const [showAllowed, setShowAllowed] = useState(false);
  const [toast, setToast] = useState(false);
  // `run` es el escenario a la vista; `want`, el que se pidió. Solo se cambia cuando sus datos ya llegaron: si la descarga
  // tarda o falla, se sigue viendo el anterior con su botón, y no los datos de uno bajo el número de otro.
  const [run, setRun] = useState(0);
  const [want, setWant] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const loaded = useRef<number | null>(null);
  // Lo que decidió el analista en esta visita: solo en memoria del navegador, se pierde al recargar.
  const [review, setReview] = useState<Record<string, "confirmed" | "released">>({});
  const a = HOME[lang].analyst;

  // Abrir un evento desde un enlace: la repetición va ahí y se elige su tarjeta; si es una permitida, se muestran las permitidas.
  const openSeq = useCallback((d: PanelData, s: number) => {
    setPlaying(false);
    setToast(false);
    setCursor(s);
    setSelected(s);
    if (!d.shared.decisions.some((x) => x.seq === s) && allowedOf(d).items.some((a) => a.seq === s)) setShowAllowed(true);
  }, []);

  useEffect(() => {
    // Volver al que ya está a la vista no se descarga otra vez: sin red fallaría aunque los datos ya estén aquí.
    if (loaded.current === want) return;
    let alive = true;
    const asked = performance.now();
    fetch(RUNS[want].url)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(base.error.status(r.status)))))
      .then((d: PanelData) => {
        if (!alive) return;
        if (!isPanelData(d)) throw new Error(base.error.badShape);
        // En la primera carga la selección la pone el enlace #evento-N; después, un escenario nuevo empieza limpio.
        const first = loaded.current === null;
        if (!first) {
          setPlaying(false);
          setToast(false);
          setSelected(null);
          if (location.hash.startsWith("#evento-")) history.replaceState(null, "", location.pathname);
        }
        const box = document.getElementById("repeticion")?.getBoundingClientRect();
        if (first && performance.now() - asked > 120 && box && box.top < innerHeight && box.bottom > 0) setSweep(true);
        loaded.current = want;
        setData(d);
        setRun(want);
        const s = first && want === 0 ? seqFromHash(d) : null;
        // La repetición arranca en el estado final: los dos tableros ya muestran cómo termina.
        if (s !== null) openSeq(d, s);
        else setCursor(d.events.length - 1);
      })
      // Sin red, fetch lanza TypeError con un texto distinto en cada navegador («Failed to fetch», «Load failed»…), y un wifi
      // que pide iniciar sesión responde con una página web, no con la corrida (SyntaxError; en Safari es un DOMException con
      // ese nombre, y por eso se compara el nombre y no la clase).
      .catch((e: Error) => {
        if (!alive) return;
        const why = e instanceof TypeError ? base.error.offline : e.name === "SyntaxError" ? base.error.notJson : e.message;
        if (loaded.current === null) setError(why);
        else setNotice(why);
      });
    return () => {
      alive = false;
    };
  }, [attempt, base, want, openSeq]);

  const pickRun = (i: number) => {
    setNotice(null);
    setWant(i);
    // Pedir otra vez el que falló: `want` no cambia, así que lo que reintenta es `attempt`.
    if (i === want && i !== run) setAttempt((n) => n + 1);
  };
  const loadingRun = want !== run && !notice;

  const iso = useMemo(() => (data ? view(data, data.isolated) : null), [data]);
  const sha = useMemo(() => (data ? view(data, data.shared) : null), [data]);
  const allowed = useMemo(() => (data ? allowedOf(data) : null), [data]);
  const allowedBySeq = useMemo(() => new Map(allowed?.items.map((a) => [a.seq, a])), [allowed]);
  const users = useMemo(() => [...new Set(data?.events.map((e) => e[2]))].sort(), [data]);
  const total = data?.events.length ?? 0;
  const done = cursor >= total - 1 && total > 0;

  // Al cargar, un enlace a una sección que se pinta tarde (/#decisiones) o a un momento de la corrida 42 (/#evento-1653)
  // lleva ahí. Un evento siempre abre su tarjeta: la de la alerta, el bloqueo o la permitida, o la que explica por qué no
  // hubo decisión. Solo en la primera carga: cambiar de semilla no debe mover la página.
  const firstLoad = useRef(true);
  useEffect(() => {
    if (!data) return;
    const first = firstLoad.current;
    firstLoad.current = false;
    // behavior "instant" y la espera: el html tiene scroll-behavior: smooth, y un desplazamiento suave largo al cargar se corta.
    // Si el desplazamiento suave del navegador todavía iba en camino, su último cuadro empuja la página de más (en celular,
    // el título quedaba bajo la barra): dos cuadros después ya terminó y se vuelve a alinear.
    const go = (target: () => Element | null) =>
      setTimeout(() => {
        const el = target();
        if (!el) return;
        // Si el panel va entrando (Entrances lo sube 18 px), se termina antes de medir: si no, el título acaba bajo la barra.
        const align = () => {
          for (const a of el.closest(".panel")?.getAnimations() ?? []) a.finish();
          el.scrollIntoView({ block: "start", behavior: "instant" });
        };
        align();
        requestAnimationFrame(() => requestAnimationFrame(align));
      }, 150);
    const section = LATE_SECTIONS.exec(location.hash)?.[1];
    if (first && section) go(() => document.getElementById(section));
    if (data.seed !== 42) return;
    const jump = () =>
      go(() => {
        revealPressed();
        return document.querySelector("#decisiones article");
      });
    if (seqFromHash(data) !== null) {
      history.scrollRestoration = "manual";
      jump();
    }
    const onHash = () => {
      const s = seqFromHash(data);
      if (s === null) return;
      openSeq(data, s);
      jump();
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [data, openSeq]);

  const acc = useRef(0);
  const dragging = useRef(false);
  useEffect(() => {
    if (!playing || !data) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      // Con la pestaña oculta el navegador detiene los cuadros: al volver se sigue donde iba, sin saltarse lo que faltaba ver.
      // Mientras se arrastra la línea de tiempo manda el dedo: la repetición espera.
      if (!dragging.current) acc.current += (Math.min(now - last, 250) / 1000) * SPEEDS[speed].perSec;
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

  const seek = (c: number) => {
    setToast(false);
    setCursor(c);
  };
  const drag = useCallback((on: boolean) => {
    dragging.current = on;
  }, []);

  const toggle = useCallback(() => {
    if (done) setCursor(-1);
    setToast(false);
    setPlaying((p) => !p);
  }, [done]);

  // Espacio reproduce o pausa solo con el foco dentro de la repetición y fuera de un control nativo (en la práctica, la
  // línea de tiempo). En el resto de la página baja, como siempre, y abre una traza o pulsa un botón con el foco.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.code !== "Space" || !el.closest?.("#repeticion") || el.closest("button, a, summary, input, select, textarea")) return;
      e.preventDefault();
      toggle();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle]);

  // Las secciones de después (semana 2, 200 corridas, «Intenta robar», «Revísalo») no dependen de la corrida:
  // se pintan también mientras carga o si falla, así quedan en el HTML del servidor.
  if (error)
    return (
      <>
      {/* Con sus ids, para que «Repetición» y «Decisiones» en la barra sigan llevando a algún lado. */}
      <section id="repeticion" aria-label={t.player.title}>
        <span id="decisiones" />
        <ErrorState
          cause={t.error.cause(error)}
          fix={t.error.fix}
          labels={t.error}
          onRetry={() => {
            setError(null);
            setAttempt((a) => a + 1);
          }}
        />
      </section>
      {after}
      </>
    );
  if (!data || !iso || !sha || !allowed)
    return (
      <>
        <PanelSkeleton t={t} />
        {after}
      </>
    );

  // Antes de darle play, ataques y decisiones muestran la corrida completa para que la página nunca se vea vacía.
  const shown = cursor < 0 ? total - 1 : cursor;
  const now = cursor >= 0 ? data.events[cursor] : null;
  const isoState = stateAt(data.events, iso, cursor);
  const shaState = stateAt(data.events, sha, cursor);
  const endIso = stateAt(data.events, iso, total - 1).stolen;
  const endSha = stateAt(data.events, sha, total - 1).stolen;
  const flagged = sha.run.decisions.filter((d) => d.seq <= shown).reverse();
  const items: { seq: number; action: Action }[] = [
    ...flagged.map((d) => ({ seq: d.seq, action: d.action })),
    ...(showAllowed ? allowed.items.filter((a) => a.seq <= shown).map((a) => ({ seq: a.seq, action: "ALLOW" as const })) : []),
  ].sort((a, b) => b.seq - a.seq);

  // La tarjeta: lo elegido si ya pasó en la repetición; si no, la última alerta o bloqueo.
  let card: Card | null = null;
  if (selected !== null && selected <= shown) {
    const d = sha.bySeq.get(selected);
    const a = allowedBySeq.get(selected);
    if (d) card = { kind: "flagged", d };
    else if (a) card = showAllowed ? { kind: "allowed", a, rebuilt: allowed.rebuilt } : null;
    else card = { kind: "none", seq: selected, verdict: verdictOf(data, sha.by, selected) };
  }
  if (!card && flagged[0]) card = { kind: "flagged", d: flagged[0] };
  // Si todavía no hay alertas ni bloqueos pero sí permitidas a la vista, se abre la más reciente.
  const lastAllowed = allowedBySeq.get(items.find((it) => it.action === "ALLOW")?.seq ?? -1);
  if (!card && lastAllowed) card = { kind: "allowed", a: lastAllowed, rebuilt: allowed.rebuilt };
  const firstItem = Math.min(sha.run.decisions[0]?.seq ?? Infinity, showAllowed ? (allowed.items[0]?.seq ?? Infinity) : Infinity);
  // En pantallas bajas o angostas los dos tableros no caben con los controles: lo robado se repite junto a la línea de tiempo.
  const tally = cursor < 0 || done ? { label: t.player.atEnd, iso: endIso, sha: endSha } : { label: t.player.soFar, iso: isoState.stolen, sha: shaState.stolen };

  return (
    <>
      {/* 1. Repetición: la acción principal y los dos sistemas lado a lado */}
      <section id="repeticion" aria-labelledby="rep-title" className="section relative">
        {sweep && (
          <SkeletonSweep>
            <div className="section">
              <SkeletonShape t={t} />
            </div>
          </SkeletonSweep>
        )}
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
              <Segmented label={t.player.run} value={run} onChange={pickRun} options={RUNS.map((r, i) => ({ value: i, label: t.player.runLabel(i + 1) }))} />
              <p className="small min-w-[16rem] flex-1" aria-live="polite" aria-busy={loadingRun || undefined}>
                {loadingRun ? `${t.player.loadingRun(want + 1)}…` : data.source.meko ? t.player.runMeko(data.events.length.toLocaleString("en-US"), data.shared.metrics.decisions, data.shared.decisions.length) : t.player.runLocal(data.seed)}
              </p>
            </div>
            {notice && (
              <div role="alert" className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2">
                <p className="small min-w-[14rem] flex-1 text-ink">
                  <b className="font-semibold text-bad">{t.error.runTitle(want + 1)}</b> {t.error.runKeep(notice, run + 1)}
                </p>
                <Button onClick={() => pickRun(want)}>{t.error.retry}</Button>
              </div>
            )}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-3">
              <Button variant="primary" onClick={toggle} className="min-w-[150px] max-sm:w-full max-[359px]:gap-1.5 max-[359px]:px-2 max-[359px]:text-[15px]" icon={playing ? <Pause className="size-5 shrink-0" fill="currentColor" strokeWidth={0} aria-hidden /> : <Play className="size-5 shrink-0" fill="currentColor" strokeWidth={0} aria-hidden />}>
                {playing ? t.player.pause : done ? t.player.again : t.player.play}
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  if (done) return;
                  setPlaying(false);
                  setCursor(total - 1);
                  setToast(true);
                }}
                aria-disabled={done || undefined}
              >
                {t.player.end}
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  if (cursor < 0) return;
                  setPlaying(false);
                  setToast(false);
                  setCursor(-1);
                  setSelected(null);
                }}
                aria-disabled={cursor < 0 || undefined}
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
            <div className="mt-8">
              <Timeline data={data} cursor={cursor} onSeek={seek} onDrag={drag} t={t} />
            </div>
            <div className="small flex flex-wrap items-start justify-between gap-x-8 gap-y-2">
              {/* A menos de 360 px estos dos renglones cambian de alto con los dígitos: se reserva el máximo para que nada salte. */}
              <div className="flex flex-col gap-0.5">
                <span className="font-medium text-ink max-[359px]:min-h-[2lh]"><Digits>{now ? t.player.eventAt(cursor, when(now, t.locale)) : t.player.notStarted}</Digits></span>
                <span data-tally className="max-[359px]:min-h-[3lh] [@media(min-width:1024px)_and_(min-height:820px)]:hidden">
                  {tally.label} {t.side.alone} <b className={`font-semibold ${tally.iso ? "text-bad" : "text-ink"}`}><Digits>{money(tally.iso)}</Digits></b> · {t.side.meko} <b className={`font-semibold ${tally.sha ? "text-bad" : "text-ink"}`}><Digits>{money(tally.sha)}</Digits></b>
                </span>
              </div>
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
            <Side t={t} title={t.side.alone} sub={t.side.aloneSub} tone="silo" state={isoState} end={endIso} events={data.events} users={users} v={iso} cursor={cursor} />
            <Side t={t} title={t.side.meko} sub={t.side.mekoSub} tone="meko" state={shaState} end={endSha} events={data.events} users={users} v={sha} cursor={cursor} />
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
      <section id="ataques" aria-labelledby="ataques-title" className="section">
        <div className="wrap">
          <h2 id="ataques-title" className="h2 mb-10 max-w-[30ch]">
            {t.attacks.title}
          </h2>
          <div className="panel p-5 sm:p-8">
            <Attacks t={t} data={data} iso={iso} sha={sha} cursor={shown} />
          </div>
        </div>
      </section>

      {/* 3. Decisiones: lista, explicación y lo que recordó la memoria */}
      <section id="decisiones" aria-labelledby="dec-title" className="section">
        <div className="wrap">
          <h2 id="dec-title" className="h2">
            {t.decisions.title}
          </h2>
          <p className="lead mt-4 max-w-[62ch]">{a.who}</p>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2">
            <Switch
              checked={showAllowed}
              onChange={(on) => {
                setShowAllowed(on);
                // Al apagarlas, el enlace a una permitida ya no es lo que se ve (y al abrirlo las volvería a encender).
                if (!on && selected !== null && allowedBySeq.has(selected)) {
                  setSelected(null);
                  if (location.hash === `#evento-${selected}`) history.replaceState(null, "", location.pathname);
                }
              }}
            >
              {t.decisions.showAllowed}
            </Switch>
            {showAllowed && allowed.rebuilt && <p className="small max-w-[62ch]">{t.decisions.allowedNote(allowed.items.length, allowed.total)}</p>}
          </div>
          {!card && items.length === 0 ? (
            <EmptyState icon={<ShieldCheck className="size-6 text-brand" strokeWidth={SW} aria-hidden />} title={t.decisions.emptyTitle} hint={t.decisions.emptyHint(Number.isFinite(firstItem) ? firstItem : 0, playing)} />
          ) : (
            <div className={`mt-6 grid items-start gap-5 lg:gap-8 ${items.length ? "lg:grid-cols-[280px_minmax(0,1fr)]" : ""}`}>
              {items.length > 0 && (
                <ul
                  id="lista-decisiones"
                  aria-label={t.decisions.list}
                  // Con las permitidas son 70 a 110: también en celular van en columna con scroll propio, no en una tira.
                  className={`relative -mx-5 flex snap-x scroll-px-5 gap-2 overflow-x-auto px-5 pb-2 sm:-mx-8 sm:px-8 lg:mx-0 lg:flex-col lg:gap-1 lg:p-0 ${showAllowed ? "max-lg:max-h-[26rem] max-lg:snap-none max-lg:flex-col max-lg:gap-1 max-lg:overflow-y-auto max-lg:pt-1.5 lg:max-h-[42rem] lg:overflow-y-auto lg:p-1" : "lg:overflow-visible"}`}
                >
                  {items.map((it) => {
                    const on = !!card && card.kind !== "none" && cardSeq(card) === it.seq;
                    const e = data.events[it.seq];
                    return (
                      <li key={it.seq} className="shrink-0 snap-start">
                        <button
                          data-seq={it.seq}
                          onClick={() => {
                            setSelected(it.seq);
                            // Los enlaces directos apuntan a la corrida 42; en las otras no se escribe para no abrir otro evento.
                            // Sin restauración automática: al recargar, el navegador no pisa el salto a la tarjeta.
                            if (data.seed === 42) {
                              history.scrollRestoration = "manual";
                              history.replaceState(null, "", `#evento-${it.seq}`);
                            }
                          }}
                          aria-pressed={on}
                          className={`press flex min-h-[60px] w-full cursor-pointer items-center gap-3 rounded-control px-3 text-left leading-tight max-lg:pr-5 ${on ? "bg-paper shadow-[inset_0_0_0_2px_var(--brand)]" : "max-lg:bg-paper hover:bg-ink/6"}`}
                        >
                          <ActionIcon t={t} action={it.action} attacker={e[9] !== null} />
                          <span>
                            <span className="block text-[16px] font-semibold">
                              {t.names.event[e[3]]}, {e[2]}
                            </span>
                            <span className="small mt-0.5 block">{t.decisions.event(it.seq)}</span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
              {card && (
                <motion.div key={`${card.kind}-${cardSeq(card)}`} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }} className="panel min-w-0 p-5 sm:p-9">
                  <DecisionCard t={t} data={data} card={card} />
                  {card.kind === "flagged" && (
                    <div id="grafo" className="mt-8 border-t border-line pt-8">
                      <h3 className="h3">{t.graph.title}</h3>
                      <div className="mt-5">
                        <SignalGraph t={t.graph} data={data} d={card.d} />
                      </div>
                    </div>
                  )}
                  {card.kind === "flagged" && (
                    <AnalystReview
                      lang={lang}
                      action={card.d.action}
                      state={review[`${data.seed}-${card.d.seq}`]}
                      onChange={(v) => setReview((r) => {
                        const key = `${data.seed}-${card.d.seq}`;
                        const next = { ...r };
                        if (v) next[key] = v;
                        else delete next[key];
                        return next;
                      })}
                    />
                  )}
                </motion.div>
              )}
            </div>
          )}
          <p className="small mt-8 max-w-[70ch]">
            <CentroNote lang={lang} text={a.own} /> <code className="inline-block font-mono text-[14px] text-ink">pnpm run:compare --events {lang === "es" ? "archivo.json" : "file.json"}</code>
          </p>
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

/** Frase con el enlace al centro de control en medio. */
function CentroNote({ lang, text }: { lang: Lang; text: { before: string; link: string; after: string } }) {
  return (
    <>
      {text.before}{" "}
      <Link className="font-semibold text-ink underline underline-offset-2" href={CENTRO_PATH[lang]}>
        {text.link}
      </Link>
      {text.after}
    </>
  );
}

/** Confirmar o liberar una alerta o un bloqueo, como haría el analista. No se guarda: es solo para mostrar el flujo. */
function AnalystReview({ lang, action, state, onChange }: { lang: Lang; action: Action; state?: "confirmed" | "released"; onChange: (v: "confirmed" | "released" | null) => void }) {
  const a = HOME[lang].analyst;
  // Los botones se cambian por otros: tras cada clic el foco pasa al botón nuevo para no perderse en <body>.
  const box = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    box.current?.querySelector<HTMLButtonElement>("button")?.focus();
  }, [state]);
  const pick = (v: "confirmed" | "released" | null) => {
    moved.current = true;
    onChange(v);
  };
  const text = state === "confirmed" ? a.confirmed : state === "released" ? (action === "BLOCK" ? a.releasedBlock : a.released) : "";
  return (
    <div ref={box} className="mt-8 flex flex-col gap-3 border-t border-line pt-6">
      {/* Región viva siempre montada: el lector anuncia el cambio aunque el aviso visible aparezca nuevo. */}
      <p role="status" className="sr-only">
        {text}
      </p>
      {state ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <p aria-hidden className={`flex items-center gap-2 font-semibold ${state === "confirmed" ? "text-bad" : "text-ink"}`}>
            {state === "confirmed" ? <ShieldX className="size-5" strokeWidth={SW} aria-hidden /> : <ShieldCheck className="size-5" strokeWidth={SW} aria-hidden />}
            {text}
          </p>
          <Button variant="ghost" icon={<Undo2 className="size-5" strokeWidth={SW} aria-hidden />} onClick={() => pick(null)}>
            {a.undo}
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-3">
          <Button variant="primary" icon={<ShieldX className="size-5" strokeWidth={SW} aria-hidden />} onClick={() => pick("confirmed")}>
            {a.confirm}
          </Button>
          <Button icon={<ShieldCheck className="size-5" strokeWidth={SW} aria-hidden />} onClick={() => pick("released")}>
            {a.release}
          </Button>
        </div>
      )}
      <p className="small">
        {a.local} <CentroNote lang={lang} text={a.effect} />
      </p>
    </div>
  );
}
