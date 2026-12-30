"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { ArrowRight, CircleDollarSign, Lock, Minus, Plus, TriangleAlert, X } from "lucide-react";
import { BLOCK_AT } from "@/lib/agents/constants";
import { money } from "@/lib/format";
import type { Lang } from "@/lib/i18n";
import type { SideResult, StepResult, TryResult } from "@/lib/try-attack";
import { TRY } from "@/lib/try-i18n";
import { headlineOf } from "@/lib/try-headline";
import { addMove, canAdd, CUSTOMERS, MAX_MOVES, MOVE_KINDS, PLAN_IDS, PLANS, removeMove, WAITS, type Attack, type Move, type MoveKind, type PlanId } from "@/lib/try-plans";
import { arrowRadio, Button, Digits, Segmented } from "./ui";

const SW = 2;
const FIRST = PLAN_IDS[0];
type T = (typeof TRY)["es"];

/** Los vigilantes y el flujo llegan aparte, cuando la sección está cerca: la portada no carga con ellos al abrir. */
const engine = () => import("@/lib/try-attack");

/** Lo que se ve: el ataque y su resultado con cada espera (WAITS) cambian siempre juntos, nunca unas jugadas con el resultado de otras. */
interface View extends Attack {
  plan: PlanId | "own";
  runs: TryResult[];
  /** Qué se acaba de agregar o quitar. Se le anuncia al lector de pantalla; si se quitó algo, también se ve. */
  note?: { text: string; visible: boolean };
}
type Wanted = Omit<View, "runs">;

export function TryBank({ lang, initial }: { lang: Lang; initial: TryResult[] }) {
  const t = TRY[lang];
  const [view, setView] = useState<View>({ plan: FIRST, ...PLANS[FIRST], runs: initial });
  const [status, setStatus] = useState<"idle" | "busy" | "failed">("idle");
  const [touched, setTouched] = useState(false); // el lector de pantalla solo anuncia lo que cambió la persona
  const want = useRef<Wanted>({ plan: FIRST, ...PLANS[FIRST] }); // lo último que se pidió: dos clics seguidos se suman aunque el primero no haya llegado
  const own = useRef<Pick<View, "moves" | "origin">>({ moves: [], origin: "mexico" });
  const root = useRef<HTMLDivElement>(null);
  const result = useRef<HTMLHeadingElement>(null);
  const reveal = useRef(false); // el último toque fue en un plan o en una opción: hay que ver el resultado
  const focusRow = useRef<number | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const adds = useRef<HTMLDivElement>(null);
  const hold = useRef<{ el: HTMLElement; top: number } | null>(null); // lo que se queda quieto en la pantalla durante el cambio, y dónde estaba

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

  // Al cambiar las jugadas crece o se encoge el resultado de arriba, y cada navegador compensa distinto: en Safari la lista
  // brincaba cientos de pixeles y el resumen se salía de la pantalla. Aquí se compensa igual en todos, con lo suyo apagado mientras.
  useLayoutEffect(() => {
    if (!hold.current) return;
    const { el, top } = hold.current;
    hold.current = null;
    const page = document.documentElement.style;
    page.overflowAnchor = "none"; // antes de medir: la medida ya acomoda la página
    window.scrollBy({ top: el.getBoundingClientRect().top - top, behavior: "instant" });
    requestAnimationFrame(() => requestAnimationFrame(() => (page.overflowAnchor = "")));
  }, [view]);

  // Al quitar una jugada su botón desaparece: el foco pasa a la que queda en su lugar, y si no queda ninguna, a «Agregar».
  useEffect(() => {
    if (focusRow.current === null) return;
    const rows = root.current!.querySelectorAll<HTMLButtonElement>("[data-remove]");
    const next = rows[Math.min(focusRow.current, rows.length - 1)] ?? root.current!.querySelector<HTMLButtonElement>("[data-add]");
    focusRow.current = null;
    // De golpe: el desplazamiento suave del foco seguía corriendo y movía la página si se agregaba otra jugada enseguida.
    next?.focus({ preventScroll: true });
    next?.scrollIntoView({ block: "nearest", behavior: "instant" });
  }, [view]);

  // En celular el resultado puede quedar debajo de la pantalla: se acerca lo justo, sin mover el foco (con reduced-motion, de golpe).
  useEffect(() => {
    if (reveal.current) result.current!.scrollIntoView({ block: "nearest" });
    reveal.current = false;
  }, [view]);

  const run = useCallback(async (next: Wanted, still?: HTMLElement | null) => {
    want.current = next;
    if (next.plan === "own") own.current = { moves: next.moves, origin: next.origin };
    setTouched(true);
    // «Calculando…» solo si tarda (la primera vez, con la red lenta): lo normal son unos milisegundos.
    const slow = setTimeout(() => want.current === next && setStatus("busy"), 250);
    try {
      const runs = await (await engine()).tryWaits({ moves: next.moves, origin: next.origin });
      if (want.current !== next) return;
      hold.current = still ? { el: still, top: still.getBoundingClientRect().top } : null;
      setView({ ...next, runs });
      setStatus("idle");
    } catch {
      if (want.current === next) setStatus("failed");
    } finally {
      clearTimeout(slow);
    }
  }, []);

  // Sobre qué se hace el siguiente cambio: lo último que se pidió o, si eso no se pudo calcular, lo que sigue a la vista.
  const base = (): Wanted => (status === "failed" ? view : want.current);
  const pickPlan = (plan: PlanId | "own") => {
    if (plan === want.current.plan && status !== "failed") return;
    run({ plan, ...(plan === "own" ? { ...own.current, waitMin: base().waitMin } : PLANS[plan]) });
  };
  // La espera no recalcula nada: ya están las cuatro. Si hay un cálculo en camino, llega con la espera recién elegida.
  const pickWait = (waitMin: number) => {
    setTouched(true);
    Object.assign(want.current, { waitMin, note: undefined });
    setView((v) => ({ ...v, waitMin, note: undefined }));
  };
  // Cualquier cambio en las jugadas o en la conexión ya es un plan propio.
  const edit = (change: Partial<Wanted>, still?: HTMLElement | null) => {
    const { moves, origin, waitMin } = base();
    run({ moves, origin, waitMin, ...change, plan: "own" }, still);
  };
  const describe = ({ kind, who }: Move) => t.moves.did[kind](CUSTOMERS[who].name, money(CUSTOMERS[who].payout));
  const add = (kind: MoveKind) => {
    const { moves } = base();
    if (!canAdd(moves, kind)) return;
    // Con la última jugada posible estos botones se apagan: el foco pasa a la lista.
    if (moves.length + 1 === MAX_MOVES) focusRow.current = moves.length;
    const next = addMove(moves, kind);
    edit({ moves: next, note: { text: t.moves.added(next.length, MAX_MOVES, describe(next[moves.length])), visible: false } }, adds.current); // el botón se queda bajo el dedo
  };
  const remove = (i: number) => {
    const { moves } = base();
    if (!moves[i]) return;
    focusRow.current = i;
    const next = removeMove(moves, i);
    edit({ moves: next, note: { text: t.moves.removed(i + 1, describe(moves[i]), moves.length - 1 - next.length, next.length), visible: true } }, list.current);
  };

  const now = view.runs[(WAITS as readonly number[]).indexOf(view.waitMin)];
  const outcome = headlineOf(view.moves, now);
  const head = t.headline[outcome];
  const better = now.shared.stolen < now.alone.stolen;

  return (
    <div
      ref={root}
      // Con teclado, Safari a veces corta el desplazamiento al foco y el resumen pegado abajo lo tapa: al asentarse, se acerca lo justo.
      onFocus={({ target }) => {
        if (target.matches(":focus-visible")) setTimeout(() => document.activeElement === target && target.scrollIntoView({ block: "nearest" }), 400);
      }}
      className="mt-8"
      aria-busy={status === "busy" || undefined}
      // Con el teclado (detail 0) la página no se mueve sola: quien recorre las opciones con las flechas no pierde su lugar.
      onClickCapture={(e) => (reveal.current = e.detail > 0 && (e.target as Element).closest("[role=radio]") !== null)}
    >
      {/* En celular solo los nombres, de dos en dos: así el resultado queda cerca. La descripción del elegido va debajo. */}
      <div role="radiogroup" aria-label={t.plans.label} onKeyDown={arrowRadio} className="solo-js grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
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
              className={`flex min-h-14 cursor-pointer flex-col gap-1 rounded-panel bg-paper p-3 text-left max-sm:justify-center sm:p-4 press lift ${on ? "shadow-[inset_0_0_0_2px_var(--brand)]" : "shadow-[inset_0_0_0_1px_var(--line)] hover:shadow-[inset_0_0_0_1px_var(--line-strong)]"}`}
            >
              <span className="h3 max-sm:text-[17px]">{t.plans[id].t}</span>
              <span className="small max-sm:hidden">{t.plans[id].d}</span>
            </button>
          );
        })}
      </div>
      <p className="solo-js small mt-3 sm:hidden">{t.plans[view.plan].d}</p>

      <div className="panel mt-4 sm:mt-5">
        <div className="solo-js flex flex-wrap gap-x-10 gap-y-4 border-b border-line p-5 sm:px-7">
          <Field label={t.wait}>
            <Segmented
              label={t.wait}
              value={view.waitMin}
              onChange={pickWait}
              options={WAITS.map((w) => ({ value: w as number, label: t.waits[w] }))}
            />
          </Field>
          <Field label={t.origin}>
            <Segmented
              label={t.origin}
              describedBy="intenta-conexion"
              value={view.origin}
              onChange={(origin) => origin !== base().origin && edit({ origin })}
              options={(["abroad", "mexico"] as const).map((o) => ({ value: o, label: t.origins[o] }))}
            />
            <span id="intenta-conexion" className="small">
              {t.connection[view.origin]}
            </span>
          </Field>
        </div>

        <div className="p-5 sm:p-7">
          <p role="status" className="sr-only">
            {touched ? (status === "busy" ? "" : `${view.note ? `${view.note.text} ` : ""}${t.live(head, money(now.alone.stolen), money(now.shared.stolen))}`) : ""}
          </p>
          {/* El margen de abajo es el alto de las dos cifras: al acercar el titular entran con él. */}
          <h3 ref={result} data-headline className="scroll-mb-44 scroll-mt-4 text-balance text-[1.5rem] font-bold leading-tight tracking-[-0.02em] sm:text-[1.75rem]">
            {head}
          </h3>
          {status === "failed" && (
            <div role="alert" className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
              <p className="font-semibold text-bad">{t.failed}</p>
              <Button onClick={() => run({ ...want.current })}>{t.retry}</Button>
            </div>
          )}
          {status === "busy" && <p className="small mt-2">{t.loading}</p>}
          {/* Las dos cifras quedan lado a lado también en celular; las señales de cada sistema van debajo, ahí una tras otra. */}
          <div className="mt-4 grid grid-cols-2 gap-x-5 gap-y-6 sm:mt-6 md:gap-x-10">
            <Score t={t} title={t.alone} side={now.alone} moves={view.moves} />
            <Score t={t} title={t.shared} side={now.shared} moves={view.moves} better={better} />
            {(outcome === "won" || outcome === "late" || outcome === "other") && (
              <div className="col-span-2 max-w-[68ch]">
                <p>
                  {t.gap[outcome]} {outcome === "won" && new Set(view.moves.map((m) => m.who)).size === 1 && `${t.gap.single} `}
                  {t.realLimit}
                </p>
                <a className="link" href={`https://github.com/ALFA117/contextcon-atacante/blob/main/${lang === "es" ? "README.es.md#límites" : "README.md#limits"}`}>
                  {t.limits}
                </a>
              </div>
            )}
            <Why t={t} title={t.alone} side={now.alone} />
            <Why t={t} title={t.shared} side={now.shared} memory />
          </div>
        </div>

        <div className="grid gap-x-10 gap-y-8 border-t border-line p-5 sm:p-7 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div ref={list}>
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
                {view.moves.map((move, i) => (
                  <li key={i} className="grid grid-cols-[1.5rem_minmax(0,1fr)_44px] items-center gap-x-3 border-t border-line py-2 sm:grid-cols-[1.5rem_minmax(0,1fr)_8rem_8rem_44px]">
                    <span className="self-start pt-0.5 font-semibold text-ink-2 tabular-nums sm:self-center sm:pt-0">{i + 1}</span>
                    <span className="leading-snug">
                      {describe(move)}
                      <span className="small block">{elapsed(t, i * view.waitMin)}</span>
                    </span>
                    <span className="col-span-2 col-start-2 row-start-2 mt-1 flex flex-col gap-y-1 sm:contents">
                      <Step t={t} label={t.moves.short.alone} step={now.alone.steps[i]} kind={move.kind} />
                      <Step t={t} label={t.moves.short.shared} step={now.shared.steps[i]} kind={move.kind} />
                    </span>
                    <button
                      type="button"
                      data-remove
                      aria-label={t.moves.remove(i + 1, describe(move))}
                      onClick={() => remove(i)}
                      className="solo-js col-start-3 scroll-mb-72 sm:scroll-mb-40 row-start-1 grid size-11 cursor-pointer place-items-center rounded-control text-ink-2 transition-colors hover:bg-surface hover:text-ink sm:col-start-5"
                    >
                      <X className="size-5" strokeWidth={SW} aria-hidden />
                    </button>
                  </li>
                ))}
              </ol>
            )}
            <div ref={adds} role="group" aria-labelledby="intenta-agregar" className="solo-js mt-5">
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
                    onClick={() => add(kind)}
                    className="inline-flex min-h-11 scroll-mb-72 sm:scroll-mb-40 cursor-pointer items-center gap-1.5 rounded-control border border-line-strong px-3 py-2 press text-left text-[16px] font-medium leading-tight hover:border-ink hover:bg-surface disabled:pointer-events-none disabled:opacity-45"
                  >
                    <Plus className="size-4 shrink-0" strokeWidth={SW} aria-hidden />
                    {t.moves.adds[kind]}
                  </button>
                ))}
              </div>
              {(view.moves.length >= MAX_MOVES || !view.moves.some((m) => m.kind === "login")) && <p className="small mt-3">{view.moves.length >= MAX_MOVES ? t.moves.full(MAX_MOVES) : t.moves.needLogin}</p>}
            </div>
            {/* Al armar un ataque propio el titular queda lejos: este resumen acompaña a la lista. El role=status ya lo anuncia. */}
            <div
              data-summary
              aria-hidden
              className={`solo-js mt-6 rounded-control border border-line-strong bg-surface px-4 py-3 leading-snug ${view.plan === "own" ? "sticky bottom-[max(12px,env(safe-area-inset-bottom))]" : ""}`}
            >
              {view.note?.visible && <p className="small mb-2">{view.note.text}</p>}
              <p className="font-semibold">{head}</p>
              <p className="mt-1 flex flex-wrap gap-x-5 gap-y-1">
                <span>
                  {t.compare.alone} <Amount n={now.alone.stolen} />
                </span>
                <span>
                  {t.compare.shared} <Amount n={now.shared.stolen} better={better} />
                </span>
              </p>
            </div>
          </div>
          <Compare t={t} runs={view.runs} waitMin={view.waitMin} />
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

function elapsed(t: T, min: number) {
  if (min === 0) return t.moves.start;
  if (min < 60) return t.moves.after(String(min), "min");
  return min < 48 * 60 ? t.moves.after(String(min / 60), "h") : t.moves.after(String(min / 1440), "d");
}

/* Un sistema: cuánto te llevaste y dónde te frenaron. Lima solo si la memoria evitó algo que los agentes solos dejaron pasar. */
function Score({ t, title, side, moves, better = false }: { t: T; title: string; side: SideResult; moves: Move[]; better?: boolean }) {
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
          {block && <span className="block font-normal text-ink">{moves[block.move].kind === "guess" ? t.blockedOrigin : t.froze(CUSTOMERS[moves[block.move].who].name)}</span>}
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

/** Lo robado, con los mismos colores que las cifras grandes. */
function Amount({ n, better = false }: { n: number; better?: boolean }) {
  return <span className={n ? "font-semibold text-bad" : better ? "memo ml-0 font-semibold" : ""}>{money(n)}</span>;
}

/* La tesis en cuatro renglones: con el mismo ataque, lo que cambia al esperar más. */
function Compare({ t, runs, waitMin }: { t: T; runs: TryResult[]; waitMin: number }) {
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
              <td className="py-2 pl-2">
                <Amount n={runs[i].alone.stolen} />
              </td>
              <td className="py-2 pl-2">
                <Amount n={runs[i].shared.stolen} better={runs[i].shared.stolen < runs[i].alone.stolen} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
