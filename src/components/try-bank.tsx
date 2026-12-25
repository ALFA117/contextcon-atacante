"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowRight, CircleDollarSign, Lock, Minus, Plus, TriangleAlert, X } from "lucide-react";
import { BLOCK_AT } from "@/lib/agents/constants";
import { money } from "@/lib/format";
import type { Lang } from "@/lib/i18n";
import type { SideResult, StepResult, TryResult } from "@/lib/try-attack";
import { TRY } from "@/lib/try-i18n";
import { canAdd, CUSTOMERS, MAX_MOVES, MOVE_KINDS, PLAN_IDS, PLANS, removeMove, targets, WAITS, type MoveKind, type Origin, type PlanId } from "@/lib/try-plans";
import { arrowRadio, Button, Digits, Segmented } from "./ui";

const SW = 2;
const FIRST = PLAN_IDS[0];
type T = (typeof TRY)["es"];

/** Los vigilantes y el flujo llegan aparte, cuando la sección está cerca: la portada no carga con ellos al abrir. */
const engine = () => import("@/lib/try-attack");

/** Lo que se ve: las jugadas y su resultado con cada espera (WAITS) cambian siempre juntos, nunca unas con el resultado de otras. */
interface View {
  plan: PlanId | "own";
  moves: MoveKind[];
  origin: Origin;
  runs: TryResult[];
}

export function TryBank({ lang, initial }: { lang: Lang; initial: TryResult[] }) {
  const t = TRY[lang];
  const [view, setView] = useState<View>({ plan: FIRST, moves: PLANS[FIRST].moves, origin: PLANS[FIRST].origin, runs: initial });
  const [waitMin, setWait] = useState<number>(PLANS[FIRST].waitMin);
  const [status, setStatus] = useState<"idle" | "busy" | "failed">("idle");
  const [touched, setTouched] = useState(false); // el lector de pantalla solo anuncia lo que cambió la persona
  const want = useRef<Omit<View, "runs">>(view); // lo último que se pidió: dos clics seguidos se suman aunque el primero no haya llegado
  const own = useRef<Pick<View, "moves" | "origin">>({ moves: [], origin: "mexico" });
  const root = useRef<HTMLDivElement>(null);
  const focusRow = useRef<number | null>(null);

  useEffect(() => {
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        engine().catch(() => {}); // si falla, se vuelve a pedir (y se avisa) con el primer cambio
      },
      { rootMargin: "600px" },
    );
    io.observe(root.current!);
    return () => io.disconnect();
  }, []);

  // Al quitar una jugada su botón desaparece: el foco pasa a la que queda en su lugar, y si no queda ninguna, a «Agregar».
  useEffect(() => {
    if (focusRow.current === null) return;
    const rows = root.current!.querySelectorAll<HTMLButtonElement>("[data-remove]");
    const next = rows[Math.min(focusRow.current, rows.length - 1)] ?? root.current!.querySelector<HTMLButtonElement>("[data-add]");
    focusRow.current = null;
    next?.focus();
  }, [view]);

  const run = useCallback(async (next: Omit<View, "runs">) => {
    want.current = next;
    if (next.plan === "own") own.current = { moves: next.moves, origin: next.origin };
    setTouched(true);
    // «Calculando…» solo si tarda (la primera vez, con la red lenta): lo normal son unos milisegundos.
    const slow = setTimeout(() => want.current === next && setStatus("busy"), 250);
    try {
      const runs = await (await engine()).tryWaits({ moves: next.moves, origin: next.origin });
      if (want.current !== next) return;
      setView({ ...next, runs });
      setStatus("idle");
    } catch {
      if (want.current === next) setStatus("failed");
    } finally {
      clearTimeout(slow);
    }
  }, []);

  const pickPlan = (plan: PlanId | "own") => {
    if (plan === want.current.plan) return;
    if (plan !== "own") setWait(PLANS[plan].waitMin);
    run({ plan, ...(plan === "own" ? own.current : { moves: PLANS[plan].moves, origin: PLANS[plan].origin }) });
  };
  // Cualquier cambio en las jugadas o en la conexión ya es un plan propio.
  const edit = (change: Partial<Pick<View, "moves" | "origin">>) => run({ moves: want.current.moves, origin: want.current.origin, ...change, plan: "own" });

  const now = view.runs[(WAITS as readonly number[]).indexOf(waitMin)];
  const head = t.headline[headline(now)];
  const who = targets(view.moves);
  const text = (i: number) => t.moves.did[view.moves[i]](CUSTOMERS[who[i]].name, money(CUSTOMERS[who[i]].payout));

  return (
    <div ref={root} className="mt-8" aria-busy={status === "busy" || undefined}>
      <div role="radiogroup" aria-label={t.plans.label} onKeyDown={arrowRadio} className="solo-js grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {([...PLAN_IDS, "own"] as const).map((id) => {
          const on = view.plan === id;
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={on ? 0 : -1}
              onClick={() => pickPlan(id)}
              className={`flex cursor-pointer flex-col gap-1 rounded-panel bg-paper p-4 text-left transition-shadow ${on ? "shadow-[inset_0_0_0_2px_var(--brand)]" : "shadow-[inset_0_0_0_1px_var(--line)] hover:shadow-[inset_0_0_0_1px_var(--line-strong)]"}`}
            >
              <span className="h3">{t.plans[id].t}</span>
              <span className="small">{t.plans[id].d}</span>
            </button>
          );
        })}
      </div>

      <div className="panel mt-5">
        <div className="solo-js flex flex-wrap gap-x-10 gap-y-4 border-b border-line p-5 sm:px-7">
          <Field label={t.wait}>
            <Segmented
              label={t.wait}
              value={waitMin}
              onChange={(v) => {
                setTouched(true);
                setWait(v);
              }}
              options={WAITS.map((w) => ({ value: w as number, label: t.waits[w] }))}
            />
          </Field>
          <Field label={t.origin}>
            <Segmented label={t.origin} value={view.origin} onChange={(origin) => origin !== want.current.origin && edit({ origin })} options={(["abroad", "mexico"] as const).map((o) => ({ value: o, label: t.origins[o] }))} />
          </Field>
        </div>

        <div className="p-5 sm:p-7">
          <p role="status" className="sr-only">
            {touched ? (status === "busy" ? "" : t.live(head, money(now.alone.stolen), money(now.shared.stolen))) : ""}
          </p>
          <h3 className="text-balance text-[1.5rem] font-bold leading-tight tracking-[-0.02em] sm:text-[1.75rem]">{head}</h3>
          {now.shared.stolen > 0 && (
            <div className="mt-2 max-w-[68ch]">
              <p>{t.won}</p>
              <a className="link" href={`https://github.com/ALFA117/contextcon-atacante/blob/main/${lang === "es" ? "README.es.md#límites" : "README.md#limits"}`}>
                {t.limits}
              </a>
            </div>
          )}
          {status === "failed" && (
            <div role="alert" className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
              <p className="font-semibold text-bad">{t.failed}</p>
              <Button onClick={() => run({ ...want.current })}>{t.retry}</Button>
            </div>
          )}
          {status === "busy" && <p className="small mt-2">{t.loading}</p>}
          {/* Las dos cifras quedan lado a lado también en celular; las señales de cada sistema van debajo, ahí una tras otra. */}
          <div className={`grid grid-cols-2 gap-x-5 gap-y-6 md:gap-x-10 ${now.shared.stolen > 0 ? "mt-3" : "mt-6"}`}>
            <Score t={t} title={t.alone} side={now.alone} moves={view.moves} who={who} />
            <Score t={t} title={t.shared} side={now.shared} moves={view.moves} who={who} better={now.shared.stolen < now.alone.stolen} />
            <Why t={t} title={t.alone} side={now.alone} />
            <Why t={t} title={t.shared} side={now.shared} memory />
          </div>
        </div>

        <div className="grid gap-x-10 gap-y-8 border-t border-line p-5 sm:p-7 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div>
            <div className="flex items-end gap-3 sm:pr-14">
              <h3 className="h3 flex-1">{t.moves.title(view.moves.length, MAX_MOVES)}</h3>
              <span className="small hidden w-32 font-semibold sm:block" aria-hidden>
                {t.compare.alone}
              </span>
              <span className="small hidden w-32 font-semibold sm:block" aria-hidden>
                {t.compare.shared}
              </span>
            </div>
            {view.moves.length === 0 ? (
              <p className="mt-3">{t.moves.empty}</p>
            ) : (
              <ol className="mt-3 border-b border-line">
                {view.moves.map((kind, i) => (
                  <li key={i} className="grid grid-cols-[1.5rem_minmax(0,1fr)_44px] items-center gap-x-3 border-t border-line py-2 sm:grid-cols-[1.5rem_minmax(0,1fr)_8rem_8rem_44px]">
                    <span className="self-start pt-0.5 font-semibold text-ink-2 tabular-nums sm:self-center sm:pt-0">{i + 1}</span>
                    <span className="leading-snug">
                      {text(i)}
                      <span className="small block">{elapsed(t, i * waitMin)}</span>
                    </span>
                    <span className="col-span-2 col-start-2 row-start-2 mt-1 flex flex-col gap-y-1 sm:contents">
                      <Step t={t} label={t.moves.short.alone} step={now.alone.steps[i]} kind={kind} />
                      <Step t={t} label={t.moves.short.shared} step={now.shared.steps[i]} kind={kind} />
                    </span>
                    <button
                      type="button"
                      data-remove
                      aria-label={t.moves.remove(i + 1, text(i))}
                      onClick={() => {
                        focusRow.current = i;
                        edit({ moves: removeMove(want.current.moves, i) });
                      }}
                      className="solo-js col-start-3 row-start-1 grid size-11 cursor-pointer place-items-center rounded-control text-ink-2 transition-colors hover:bg-surface hover:text-ink sm:col-start-5"
                    >
                      <X className="size-5" strokeWidth={SW} aria-hidden />
                    </button>
                  </li>
                ))}
              </ol>
            )}
            <div role="group" aria-labelledby="intenta-agregar" className="solo-js mt-5">
              <p id="intenta-agregar" className="font-semibold">
                {t.moves.add}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {MOVE_KINDS.map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    data-add
                    disabled={!canAdd(view.moves, kind)}
                    onClick={() => {
                      const moves = want.current.moves;
                      if (!canAdd(moves, kind)) return;
                      // Con la última jugada posible estos botones se apagan: el foco pasa a la lista.
                      if (moves.length + 1 === MAX_MOVES) focusRow.current = moves.length;
                      edit({ moves: [...moves, kind] });
                    }}
                    className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-control border border-line-strong px-3 text-left text-[16px] font-medium leading-tight transition-colors hover:border-ink hover:bg-surface disabled:pointer-events-none disabled:opacity-45"
                  >
                    <Plus className="size-4 shrink-0" strokeWidth={SW} aria-hidden />
                    {t.moves.adds[kind]}
                  </button>
                ))}
              </div>
              {(view.moves.length >= MAX_MOVES || !view.moves.includes("login")) && <p className="small mt-3">{view.moves.length >= MAX_MOVES ? t.moves.full(MAX_MOVES) : t.moves.needLogin}</p>}
            </div>
          </div>
          <Compare t={t} runs={view.runs} waitMin={waitMin} />
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2 max-sm:w-full">
      <span className="font-semibold" aria-hidden>
        {label}
      </span>
      {children}
    </div>
  );
}

function headline({ alone, shared }: TryResult): keyof T["headline"] {
  if (shared.steps.length === 0) return "empty";
  if (shared.attempted === 0) return "noPayout";
  if (shared.stolen > 0) return shared.block ? "late" : "won";
  return alone.stolen > 0 ? "memory" : "both";
}

function elapsed(t: T, min: number) {
  if (min === 0) return t.moves.start;
  if (min < 60) return t.moves.after(String(min), "min");
  return min < 48 * 60 ? t.moves.after(String(min / 60), "h") : t.moves.after(String(min / 1440), "d");
}

/* Un sistema: cuánto te llevaste y dónde te frenaron. Lima solo si la memoria evitó algo que los agentes solos dejaron pasar. */
function Score({ t, title, side, moves, who, better = false }: { t: T; title: string; side: SideResult; moves: MoveKind[]; who: number[]; better?: boolean }) {
  const { block, stolen } = side;
  const verdict = moves.length === 0 ? t.verdict.empty : block ? t.verdict[stolen ? "partly" : "stopped"](block.move + 1, moves.length) : side.steps.includes("alert") ? t.verdict.alertOnly : t.verdict.nobody;
  return (
    <div>
      {/* En celular un título ocupa un renglón y el otro dos: se reservan dos para que las cifras queden a la misma altura. */}
      <h4 className="font-semibold leading-snug max-[480px]:min-h-[2lh]">{title}</h4>
      <p className="mt-2 flex flex-wrap items-baseline gap-x-3">
        <span className={`fig-1 py-[0.06em] max-[430px]:text-[1.75rem] ${stolen ? "text-bad" : better ? "memo" : ""}`}>
          <Digits>{money(stolen)}</Digits>
        </span>
        <span className="text-ink-2 max-sm:w-full">{t.stolen}</span>
      </p>
      <p className={`mt-3 flex items-start gap-2 font-semibold leading-snug ${stolen ? "text-bad" : ""}`}>
        {moves.length > 0 && <StepIcon icon={block ? "block" : stolen ? "taken" : "allow"} className="mt-0.5 max-[359px]:hidden" />}
        <span>
          {verdict}
          {block && <span className="block font-normal text-ink">{moves[block.move] === "guess" ? t.blockedOrigin : t.froze(CUSTOMERS[who[block.move]].name)}</span>}
        </span>
      </p>
    </div>
  );
}

/* Las señales que sumaron en el bloqueo. Si nadie te frenó, lo más cerca que estuvieron. */
function Why({ t, title, side, memory = false }: { t: T; title: string; side: SideResult; memory?: boolean }) {
  const { block, closest } = side;
  const d = block ?? closest;
  if (side.steps.length === 0) return null;
  return (
    <div className="max-md:col-span-2 max-md:border-t max-md:border-line max-md:pt-5">
      <p className="font-semibold md:sr-only">{title}</p>
      {d ? (
        <>
          <p className="small font-semibold">{block ? t.scored(d.score, BLOCK_AT) : t.closest(d.score, d.move + 1, BLOCK_AT)}</p>
          <ul className="mt-2 flex flex-col gap-2.5">
            {d.reasons.map((r) => (
              <li key={r.kind} className="grid grid-cols-[1.75rem_minmax(0,1fr)] gap-x-2">
                <span className="font-semibold">+{r.points}</span>
                <span>
                  {t.why[r.kind]}
                  {memory && r.move < d.move && (
                    <span className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1">
                      <span className="rounded-[6px] bg-brand-soft px-2 py-1 text-[14px] font-semibold leading-tight text-on-soft">{t.remembered}</span>
                      <span className="small">{t.fromMove(r.move + 1)}</span>
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="small">{t.nothing}</p>
      )}
    </div>
  );
}

type Icon = StepResult | "taken";
const ICON = { allow: ArrowRight, alert: TriangleAlert, block: Lock, prevented: Minus, taken: CircleDollarSign } as const;
const COLOR: Record<Icon, string> = { allow: "text-ink-2", alert: "text-warn", block: "text-brand", prevented: "text-ink-2", taken: "text-bad" };

function StepIcon({ icon, className = "" }: { icon: Icon; className?: string }) {
  const I = ICON[icon];
  return <I className={`size-[18px] shrink-0 ${className}`} strokeWidth={SW} aria-hidden />;
}

/** Qué pasó con una jugada en un sistema. En celular lleva el nombre del sistema; en pantallas anchas lo dice la columna. */
function Step({ t, label, step, kind }: { t: T; label: string; step: StepResult; kind: MoveKind }) {
  const taken = kind === "payout" && (step === "allow" || step === "alert");
  const icon: Icon = taken ? "taken" : step;
  return (
    <span className={`inline-flex items-center gap-1.5 text-[15px] leading-tight ${icon === "allow" || icon === "prevented" ? "" : "font-semibold"} ${COLOR[icon]}`}>
      <span className="small font-normal sm:sr-only">{label}:</span>
      <StepIcon icon={icon} />
      {taken ? (step === "alert" ? t.moves.takenAlert : t.moves.taken) : t.moves.step[step]}
    </span>
  );
}

/* La tesis en cuatro renglones: con el mismo ataque, lo que cambia al esperar más. */
function Compare({ t, runs, waitMin }: { t: T; runs: TryResult[]; waitMin: number }) {
  const amount = (n: number, better: boolean) => <span className={n ? "font-semibold text-bad" : better ? "memo ml-0 font-semibold" : ""}>{money(n)}</span>;
  return (
    <div className="lg:sticky lg:top-24 lg:self-start">
      <h3 id="intenta-esperas" className="h3">
        {t.compare.title}
      </h3>
      <table aria-labelledby="intenta-esperas" className="mt-3 w-full text-left">
        <thead>
          <tr>
            {[t.compare.wait, t.compare.alone, t.compare.shared].map((h) => (
              <th key={h} scope="col" className="small py-2 pl-2 align-bottom font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {WAITS.map((w, i) => (
            <tr key={w} className={`border-t border-line ${w === waitMin ? "bg-surface" : ""}`}>
              <th scope="row" className={`py-2 pl-2 ${w === waitMin ? "font-semibold" : "font-normal"}`}>
                {t.waits[w]}
                {w === waitMin && <span className="sr-only"> ({t.compare.now})</span>}
              </th>
              <td className="py-2 pl-2">{amount(runs[i].alone.stolen, false)}</td>
              <td className="py-2 pl-2">{amount(runs[i].shared.stolen, runs[i].shared.stolen < runs[i].alone.stolen)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
