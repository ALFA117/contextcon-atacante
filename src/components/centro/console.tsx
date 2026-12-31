"use client";

import { Pause, Play, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import { CENTRO } from "@/lib/centro-i18n";
import { money } from "@/lib/format";
import { DICT, type Lang } from "@/lib/i18n";
import { LiveStore } from "@/lib/live/store";
import { arrowRadio } from "../arrow-radio";
import { Agents } from "./agents";
import { Ask } from "./ask";
import { Attack } from "./attack";
import { Cases } from "./cases";
import { CentroProvider, useCentro, type View } from "./context";
import { Ending, endText } from "./ending";
import { Events } from "./events";
import { EventsFilePanel } from "./file";
import { clock } from "./format";
import { Loom } from "./loom";
import { Timeline } from "./timeline";
import { Digits } from "../ui";

const VIEWS: View[] = ["events", "web", "cases", "ask", "attack", "file"];
const SIDE: View[] = ["cases", "ask", "attack", "file"];
const ICON = { "aria-hidden": true, className: "size-4", strokeWidth: 2 } as const;

export default function Console({ lang }: { lang: Lang }) {
  const t = CENTRO[lang];
  const [store] = useState(() => new LiveStore());
  const snap = useSyncExternalStore(store.subscribe, store.getSnapshot);
  const [view, show] = useState<View>("events");
  const [side, setSide] = useState<View>("cases");
  // Lo elegido vale solo en la corrida donde se eligió: en otra, el mismo número es otro evento.
  const [picked, setPicked] = useState<{ run: number; id: string | null }>({ run: 0, id: null });
  const [opened, setOpened] = useState<{ run: number; seq: number | null }>({ run: 0, seq: null });
  const pick = picked.run === snap.run ? picked.id : null;
  const openCase = opened.run === snap.run ? opened.seq : null;
  const setPick = useCallback((id: string | null) => setPicked({ run: store.getSnapshot().run, id }), [store]);
  const reading = side === "cases" ? openCase : null;
  const [keys, setKeys] = useState(true);
  const bar = useRef<HTMLDivElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const endedAt = useRef(0);
  const goal = useRef<{ id: string; until: number } | null>(null);
  const focusNext = useCallback((id: string) => {
    goal.current = { id, until: performance.now() + 1500 };
  }, []);
  // En el celular todas las vistas comparten el desplazamiento: al cambiar de una a otra se empieza por arriba, no a la mitad.
  const toTop = useCallback(() => {
    requestAnimationFrame(() => {
      if (innerWidth >= 1280 || !bar.current || !top.current) return;
      const gap = top.current.getBoundingClientRect().top - bar.current.getBoundingClientRect().bottom;
      if (gap < -1) scrollBy({ top: gap, behavior: "instant" });
    });
  }, []);
  const setOpenCase = useCallback(
    (seq: number | null) => {
      setOpened({ run: store.getSnapshot().run, seq });
      if (seq !== null) toTop();
    },
    [store, toTop],
  );
  // Sin dependencias a propósito: lo que se busca puede tardar uno o dos dibujos en aparecer.
  useEffect(() => {
    const g = goal.current;
    const el = g && document.getElementById(g.id);
    if (g && (el || performance.now() > g.until)) goal.current = null;
    if (g && performance.now() <= g.until) el?.focus();
  });
  // Abre ya empezada y en marcha, para que se vea trabajar a los agentes; con «reducir movimiento» espera a que la persona le dé.
  useEffect(() => {
    void store.begin(!matchMedia("(prefers-reduced-motion: reduce)").matches);
    return store.pause;
  }, [store]);

  const setView = useCallback((v: View) => {
    show(v);
    if (SIDE.includes(v)) setSide(v);
    toTop();
  }, [toTop]);
  const look = useCallback(
    (id: string | null, stay = false) => {
      setPick(id);
      if (!id) return;
      setView("ask");
      if (!stay) focusNext("cc-a");
    },
    [setView, setPick, focusNext],
  );
  const nextCase = useCallback(async () => {
    const pressed = document.activeElement?.id === "cc-sig";
    await store.nextCase();
    if (pressed && store.getSnapshot().status === "ended") focusNext("cc-fin");
    const c = store.getSnapshot().cases[0];
    if (!c) return;
    setPick(null);
    setOpenCase(store.getSnapshot().status === "ended" ? null : c.seq);
    setView("cases");
  }, [store, setView, setPick, setOpenCase, focusNext]);

  // Atajos: solo con la consola a la vista, nunca mientras se escribe, y se pueden apagar.
  useEffect(() => {
    if (!keys) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || el.closest("input:not([type=range],[type=checkbox]), select, textarea") || !document.getElementById("consola")?.getClientRects().length) return;
      const k = e.key.toLowerCase();
      const s = store.getSnapshot();
      const c = s.cases.find((x) => x.seq === openCase && x.status === "open");
      if (k === "p") (s.status === "playing" ? store.pause : store.play)();
      else if (k === "n") void nextCase();
      else if (k === "1" && c && side === "cases") void store.confirm(c.seq);
      else if (k === "2" && c && side === "cases") void store.release(c.seq);
      else if (k === "/") {
        e.preventDefault();
        setView("ask");
        requestAnimationFrame(() => document.getElementById("cc-q")?.focus());
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [keys, store, nextCase, openCase, side, setView]);

  const ctx = useMemo(() => ({ lang, t, store, snap, pick, look, view, setView, openCase, setOpenCase, reading, focusNext }), [lang, t, store, snap, pick, look, view, setView, openCase, setOpenCase, reading, focusNext]);
  const playing = snap.status === "playing";
  const ended = snap.status === "ended";
  const latest = snap.cases[0];
  const again = ended && snap.source === "run"; // terminó la semana 1: lo que sigue es ver si se aprendió algo
  const motion = () => !matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Quien venía pulsando «Siguiente caso» o «Pausar» puede dar un clic de más justo al terminar: ese no cuenta.
  useEffect(() => {
    if (ended) endedAt.current = performance.now();
  }, [ended]);
  const tooSoon = () => ended && performance.now() - endedAt.current < 800;
  const main = async () => {
    if (tooSoon()) return;
    if (!ended) return playing ? store.pause() : store.play();
    toTop();
    if (!again) return void store.restart();
    await store.weekLater();
    await store.begin(motion());
  };
  const restart = () => {
    if (tooSoon()) return;
    toTop();
    focusNext("cc-main");
    void store.restart();
  };
  const tabs = (e: KeyboardEvent<HTMLElement>) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const all = [...e.currentTarget.querySelectorAll<HTMLElement>("[role=tab]")].filter((x) => x.offsetParent);
    const to = all[(all.indexOf(document.activeElement as HTMLElement) + step + all.length) % all.length];
    to.focus();
    to.click();
  };

  const honest = (
    <>
      {snap.source === "file" ? t.honestFile : t.honest} <a className="font-semibold underline underline-offset-2" href={`${DICT[lang].home}#meko`}>{t.official}</a>
    </>
  );

  return (
    <CentroProvider value={ctx}>
      <div className="contents" data-source={snap.source}>
        {/* En el celular la nota va arriba: la de los datos de ejemplo la pone page.tsx, junto al título. */}
        {snap.source === "file" && <p className="mini border-b border-line-strong px-4 py-2 xl:hidden">{honest}</p>}
        {/* Reloj de la corrida */}
        <div ref={bar} className="z-20 flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line-strong bg-base px-4 py-2 max-xl:sticky max-xl:top-0 xl:h-[72px] xl:flex-nowrap" role="group" aria-label={t.controls.label}>
          <div className="flex items-center gap-2 max-sm:w-full">
            {/* Siempre el mismo botón, aunque cambie lo que hace: así no se pierde el foco de quien lo pulsó. */}
            <button id="cc-main" type="button" className="cc-btn min-w-[128px] max-[359px]:min-w-0" data-main onClick={() => void main()}>
              {ended && !again ? <RotateCcw {...ICON} /> : playing ? <Pause {...ICON} /> : <Play {...ICON} />}{" "}
              {again ? t.end.next : ended ? t.controls.restart : playing ? t.controls.pause : snap.pos ? t.controls.resume : t.controls.play} {!ended && <kbd>P</kbd>}
            </button>
            <button id="cc-sig" type="button" className={`cc-btn ${ended ? "max-sm:hidden" : ""}`} disabled={ended} onClick={nextCase}>{t.controls.next} <kbd>N</kbd></button>
            <button type="button" className="cc-btn max-sm:hidden" disabled={ended} onClick={() => void store.stepOnce()}>{t.controls.step}</button>
            {snap.pos > 0 && (!ended || again) && <button type="button" className="cc-btn min-w-11 px-0! max-sm:ml-auto xl:min-w-8" aria-label={t.controls.restart} title={t.controls.restart} onClick={restart}><RotateCcw {...ICON} /></button>}
          </div>
          <div role="radiogroup" aria-label={t.controls.speed} onKeyDown={arrowRadio} className="cc-pair max-sm:hidden">
            {(["normal", "fast"] as const).map((s) => (
              <button key={s} type="button" role="radio" aria-checked={snap.speed === s} tabIndex={snap.speed === s ? 0 : -1} onClick={() => store.setSpeed(s)}>{t.controls[s]}</button>
            ))}
          </div>
          <div className="flex min-w-0 flex-1 basis-[280px] items-center gap-4">
            <Timeline />
            <p className="mini shrink-0 text-right">
              <span className="dim block">{t.sources[snap.source]}</span>
              <span className="block text-[14px] font-semibold leading-5"><Digits>{snap.now ? clock(lang, snap.now.event.ts) : t.controls.idle}</Digits></span>
              <span className="dim block min-w-[82px]"><Digits>{t.time.of(snap.pos.toLocaleString("en-US"), snap.events.length.toLocaleString("en-US"))}</Digits></span>
            </p>
          </div>
          {snap.labeled && (
            <div className="cc-money max-xl:w-full xl:border-l xl:border-line-strong xl:pl-4">
            <p id="cc-robado" className="mini dim whitespace-nowrap max-xl:hidden">{t.money.label}</p>
            <dl aria-labelledby="cc-robado" className="flex gap-x-4 max-xl:grid max-xl:max-w-[420px] max-xl:grid-cols-2">
              {(["shared", "alone"] as const).map((k) => {
                const v = k === "shared" ? snap.stolen : snap.stolenAlone;
                return (
                  <div key={k} className="whitespace-nowrap xl:min-w-[92px]">
                    <dt className="mini"><span className="max-xl:hidden">{t.money[k]}</span><span className="xl:hidden">{t.money.full[k]}</span></dt>
                    <dd className={`big ${v ? "text-bad" : ""}`}><Digits>{money(v)}</Digits></dd>
                  </div>
                );
              })}
            </dl>
            </div>
          )}
        </div>

        <div ref={top} aria-hidden />
        <Ending />
        <div className="cc-body">
          <section className="cc-zone" data-hide={view !== "events" || undefined} aria-label={t.events.title}><Events /></section>
          <section className="cc-zone" data-floor data-hide={view !== "web" || undefined} aria-label={t.web.title}><Loom /></section>
          <Agents />
          <section className="cc-zone" data-hide={!SIDE.includes(view) || undefined} aria-label={t.views[side as "cases"]}>
            <div className="cc-tabs max-xl:hidden" role="tablist" aria-label={t.views.label} onKeyDown={tabs}>
              {SIDE.map((v) => <Tab key={v} v={v} on={side === v} />)}
            </div>
            {side === "cases" ? <Cases /> : null}
            {side === "ask" ? <Ask /> : null}
            {/* Se quedan montados: el ataque a medio armar y el archivo elegido no se pierden al ver otra cosa. */}
            <div className={side === "attack" ? "contents" : "hidden"}><Attack /></div>
            <div className={side === "file" ? "contents" : "hidden"}><EventsFilePanel /></div>
          </section>
        </div>

        <footer className="cc-foot mini flex flex-wrap items-center gap-x-5 gap-y-1 border-line-strong px-4 pt-1.5 xl:border-t">
          <p className="max-xl:hidden">{honest}</p>
          <label className="ml-auto flex cursor-pointer items-center gap-2 max-xl:hidden">
            <span className="dim">{t.keys.list}</span>
            <input type="checkbox" checked={keys} onChange={(e) => setKeys(e.target.checked)} className="size-4 accent-ink" />
            {t.keys.label}
          </label>
        </footer>
        <div className="cc-tabs cc-dock xl:hidden" role="tablist" aria-label={t.views.label} onKeyDown={tabs}>
          {VIEWS.map((v) => <Tab key={v} v={v} on={view === v} />)}
        </div>
        <p className="sr-only" aria-live="polite">
          {ended ? endText(t, snap) : !latest && snap.source === "week2" ? t.end.later : latest && snap.speed === "normal" ? t.announce(t.cases.head[latest.decision.action as "ALERT" | "BLOCK"], latest.event.userId, latest.decision.score) : ""}
        </p>
      </div>
    </CentroProvider>
  );
}

function Tab({ v, on }: { v: View; on: boolean }) {
  const { t, snap, setView, setOpenCase } = useCentro();
  const todo = v === "cases" ? snap.cases.filter((c) => c.status === "open").length : 0;
  return (
    <button type="button" role="tab" aria-selected={on} tabIndex={on ? 0 : -1} onClick={() => (setView(v), v === "cases" && setOpenCase(null))}>
      {t.views[v]}
      {todo > 0 && <span className="ml-1.5 tabular-nums">{todo}</span>}
    </button>
  );
}
