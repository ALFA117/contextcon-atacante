"use client";

import { ArrowLeft } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ALERT_AT, BLOCK_AT } from "@/lib/agents/constants";
import type { Reason, SignalKind } from "@/lib/agents/types";
import type { EventType } from "@/lib/data/types";
import { money } from "@/lib/format";
import type { Case } from "@/lib/live/session";
import { netOf } from "@/lib/live/web";
import { Digits } from "../ui";
import { useCentro } from "./context";
import { Entity } from "./entity";
import { clock, hubOf, plain, span } from "./format";

type Checked = "foreign_login" | "impossible_travel" | "new_device" | "device_shared" | "ip_known_bad" | "payout_after_change";
/** Lo que los vigilantes revisan de verdad en cada tipo de evento (src/lib/agents/watchers.ts). */
const CHECKS: Partial<Record<EventType, Checked[]>> = {
  login_ok: ["new_device", "device_shared", "foreign_login", "impossible_travel", "ip_known_bad"],
  payout: ["payout_after_change", "ip_known_bad"],
};
const HISTORY = 5;

export function Cases() {
  const { t, snap, openCase, setOpenCase } = useCentro();
  // Al abrir, volver o decidir con el teclado, el foco sigue a la persona. Si el caso lo abrió el reloj, no se le quita de donde estaba.
  const goal = useRef<string | null>(null);
  useEffect(() => {
    const el = goal.current && document.getElementById(goal.current);
    if (!el) return;
    goal.current = null;
    el.focus();
  });
  const go = (seq: number | null, focus: string) => {
    goal.current = focus;
    setOpenCase(seq);
  };
  const open = snap.cases.find((c) => c.seq === openCase);
  if (open) return <Detail key={open.seq} c={open} go={go} decided={() => (goal.current = "cc-hecho")} />;
  const todo = snap.cases.filter((c) => c.status === "open");
  return (
    <div className="cc-scroll">
      <Ending />
      <div className="mini dim flex min-h-9 items-center justify-between gap-3 border-b border-line px-4 py-1">
        <p>{snap.cases.length ? t.cases.open(todo.length) : t.cases.empty}</p>
        {todo.length > 1 && (
          <button type="button" className="min-h-11 shrink-0 cursor-pointer font-semibold text-ink underline underline-offset-2 xl:min-h-6" onClick={() => go(todo.at(-1)!.seq, "cc-caso")}>{t.cases.oldest}</button>
        )}
      </div>
      <ul>
        {snap.cases.map((c) => (
          <Line key={c.seq} c={c} onOpen={() => go(c.seq, "cc-caso")} />
        ))}
      </ul>
    </div>
  );
}

const tone = (c: Case) => (c.decision.action === "BLOCK" ? "text-bad" : "text-warn");
function useTitle(c: Case) {
  const { t } = useCentro();
  return [t.cases.what[c.event.type](money(c.event.amount ?? 0)), t.cases.result[c.decision.action as "ALERT" | "BLOCK"]] as const;
}

function Line({ c, onOpen }: { c: Case; onOpen: () => void }) {
  const { t, lang } = useCentro();
  const [what, result] = useTitle(c);
  const top = c.decision.reasons.reduce((a, b) => (b.points > a.points ? b : a));
  const hub = hubOf(c);
  const short = t.cases.hub[top.kind];
  const plainly = t.short[top.kind as Checked] ?? t.signal[top.kind];
  return (
    <li className="border-b border-line">
      <button id={`cc-l${c.seq}`} type="button" onClick={onOpen} className="grid w-full cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 px-4 py-2 text-left hover:bg-surface">
        <span className="truncate">
          <span className="id mr-1.5">{c.event.userId}</span> {what} <b className={`font-semibold ${tone(c)}`}>{result}</b>
        </span>
        <span className="mini dim text-right"><Digits>{clock(lang, c.event.ts)}</Digits></span>
        <span className="mini dim truncate">{hub && short ? <><span className="font-mono">{plain(hub)}</span>, {short}</> : plainly[0].toUpperCase() + plainly.slice(1)}</span>
        <span className="mini text-right">
          <span className="dim">{t.cases.points(c.decision.score)}, </span>
          <span className={c.status === "open" ? "font-semibold" : "dim"}>{t.cases.status[c.status].toLowerCase()}</span>
        </span>
      </button>
    </li>
  );
}

/** De dónde sale una razón: de este evento, de algo que se recordó de horas antes, o de lo que la persona confirmó. */
function From({ r, c }: { r: Reason; c: Case }) {
  const { t, lang, snap } = useCentro();
  let text: string | null = null;
  if (r.kind === "known_pattern") {
    const p = snap.known.find((x) => x.entity === r.entity);
    const before = snap.remembered.some((x) => x.entity === r.entity);
    // La hora solo se dice si el caso es de esta misma corrida.
    text = before ? t.cases.from.week1 : p && snap.events[p.seq] ? t.cases.from.confirmed(clock(lang, snap.events[p.seq].ts)) : null;
  } else if (r.fromSeq !== c.seq && snap.events[r.fromSeq]) text = t.cases.from.memory(span(lang, Date.parse(c.event.ts) - Date.parse(snap.events[r.fromSeq].ts)));
  return text ? <mark className="cc-mark">{text}</mark> : t.cases.from.now;
}

function Detail({ c, go, decided }: { c: Case; go: (seq: number | null, focus: string) => void; decided: () => void }) {
  const { t, lang, snap, store } = useCentro();
  const { event: e, decision: d } = c;
  const [what, result] = useTitle(c);
  const block = d.action === "BLOCK";
  const said = new Set<string>(d.reasons.map((r) => r.kind));
  const clear = (CHECKS[e.type] ?? []).filter((k) => !said.has(k) && !(k === "device_shared" && said.has("device_farm")));
  const next = snap.cases.findLast((x) => x.status === "open" && x.seq !== c.seq);
  const right = c.truth === (c.status === "confirmed");
  const source = e.type === "login_fail";
  const history = store.session.steps.filter((s) => s.event.userId === e.userId && s.event.seq <= c.seq).slice(-HISTORY);
  const hub = hubOf(c);
  const others = hub ? [...new Set(snap.web.edges.filter((x) => x.hub === hub && x.user !== `user:${e.userId}` && x.seq <= c.seq).map((x) => x.user))] : [];
  const holder = c.heldBy === null ? null : snap.events[c.heldBy];
  // «Sigue congelada» solo es cierto mientras nadie la haya soltado.
  const [changed, setChanged] = useState(false);
  const kept = block && !changed;
  const decide = (how: (seq: number) => unknown) => {
    decided();
    how(c.seq);
  };
  return (
    <div className="cc-scroll">
      <button type="button" className="cc-btn ml-1 mt-1" data-plain onClick={() => go(null, `cc-l${c.seq}`)}>
        <ArrowLeft aria-hidden className="size-4" strokeWidth={2} /> {t.cases.back}
      </button>
      <div className="px-4 pt-1">
        <h2 id="cc-caso" tabIndex={-1} className="big outline-none">
          {what} <span className={tone(c)}>{result}</span>
        </h2>
        <p className="mt-1.5 flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <Entity id={`user:${e.userId}`} />
          <Entity id={`device:${e.deviceId}`} />
          <Entity id={source ? `ip:${e.ip}` : `subnet:${netOf(e.ip)}`} />
          <span className="mini dim"><Digits>{clock(lang, e.ts)}</Digits></span>
        </p>

        <ol className="mt-3 border-t border-line-strong" aria-label={t.cases.sum}>
          {d.reasons.map((r, i) => (
            <li key={i} className="grid grid-cols-[1fr_auto] gap-x-4 border-t border-line py-1.5 first:border-t-0">
              <span>{t.signal[r.kind]}</span>
              <span className="font-semibold tabular-nums">+{r.points}</span>
              <span className="mini dim">{t.agents.names[r.agent]}, <From r={r} c={c} /></span>
            </li>
          ))}
          <li className="grid grid-cols-[1fr_auto] items-baseline gap-x-4 border-t border-ink pb-2 pt-1.5">
            <b className="font-semibold">{t.cases.sum}</b>
            <b className="big tabular-nums">{d.score}</b>
            <span className="mini dim col-span-2">{t.cases.rule(ALERT_AT, BLOCK_AT)}</span>
          </li>
        </ol>
        <p className="border-t border-line py-2 font-semibold">{t.cases.without[c.alone.outcome](c.alone.score)}</p>

        <section className="border-t border-line-strong py-2" aria-labelledby="cc-antes">
          <h3 id="cc-antes" className="mini font-normal dim">{t.cases.history(e.userId)}</h3>
          <ol className="mt-1">
            {history.map(({ event: x, by }) => (
              <li key={x.seq} aria-current={x.seq === c.seq || undefined} className={`cc-past mini ${x.seq === c.seq ? "font-semibold" : ""}`}>
                <span className="dim"><Digits>{clock(lang, x.ts)}</Digits></span>
                <span className={`truncate ${by === null ? "" : "line-through"}`}>{t.events.did[x.type]}{x.amount !== undefined && <> <Digits>{money(x.amount)}</Digits></>}</span>
                <span className="truncate">{x.city}</span>
                <span className="truncate font-mono">{x.deviceId}</span>
              </li>
            ))}
          </ol>
          {hub && others.length > 0 && (
            <p className="mini mt-2 xl:hidden">
              <span className="dim">{t.cases.others(plain(hub))}</span> <span className="font-mono">{others.map(plain).join(", ")}</span>
            </p>
          )}
        </section>
        {clear.length > 0 && (
          <p className="mini dim border-t border-line py-2">
            {t.cases.clear} {clear.map((k) => t.short[k as Checked & SignalKind]).join(", ")}.
          </p>
        )}

        {c.status === "open" ? (
          <div className="cc-decide -mx-4 px-4 py-3" role="group" aria-labelledby="cc-decide">
            <p id="cc-decide" className="font-semibold">{!block ? t.cases.ask.alert : source ? t.cases.ask.source(e.ip) : t.cases.ask.account}</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button type="button" className="cc-btn xl:min-h-10" data-main onClick={() => decide(store.confirm)}>{t.cases.confirm} <kbd>1</kbd></button>
              <button type="button" className="cc-btn xl:min-h-10" onClick={() => decide(store.release)}>{t.cases.release} <kbd>2</kbd></button>
            </div>
            {block && <p className="mini dim mt-1.5">{t.cases.ask.hint}</p>}
          </div>
        ) : (
          <div id="cc-hecho" tabIndex={-1} className="cc-decide -mx-4 px-4 py-3 outline-none" role="status">
            <p className="font-semibold">{t.cases.status[c.status]}</p>
            <p className="mt-1">
              {holder ? (
                <>
                  {t.cases.did.held(source ? e.ip : e.userId, clock(lang, holder.ts))}{" "}
                  <button type="button" className="cursor-pointer font-semibold underline underline-offset-2" onClick={() => go(c.heldBy, "cc-caso")}>{t.cases.did.see}</button>
                </>
              ) : c.status === "released" ? t.cases.did.released(source ? e.ip : e.userId, c.setAside) : source ? t.cases.did.source(e.ip, kept) : t.cases.did.user(e.userId, kept)}
            </p>
            {c.status === "confirmed" && <p className="mt-1">{c.learned.length ? c.learned.map((p) => t.cases.did.learned(plain(p.entity))).join(" ") : repeats() ?? t.cases.did.nothing}</p>}
            {c.truth !== null && (
              <p className="mt-2">
                <b className={`font-semibold ${right ? "" : "text-bad"}`}>{right ? t.cases.truth.right : t.cases.truth.wrong}</b> {c.truth ? t.cases.truth.attacker : t.cases.truth.customer}
              </p>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              {next && <button type="button" className="cc-btn" data-main onClick={() => go(next.seq, "cc-caso")}>{t.cases.next}</button>}
              <button type="button" className="cc-btn" onClick={() => (setChanged(true), decide(c.status === "confirmed" ? store.release : store.confirm))}>{t.cases.did.undo}</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  /** El patrón de este caso ya se había aprendido en otro: no se repite, pero tampoco se dice que no deja nada. */
  function repeats() {
    const mine = [`device:${e.deviceId}`, `subnet:${netOf(e.ip)}`, `ip:${e.ip}`];
    const p = d.reasons.some((r) => ["device_farm", "slow_campaign", "ip_bruteforce", "known_pattern"].includes(r.kind)) && snap.known.find((k) => mine.includes(k.entity));
    return p ? t.cases.did.already(plain(p.entity)) : null;
  }
}

/** Qué se recuerda al empezar la segunda semana, qué pasó al terminar, y la invitación a comprobar si se aprendió algo. */
function Ending() {
  const { t, snap, store } = useCentro();
  const box = "border-b border-line-strong bg-surface px-4 py-3";
  if (snap.status !== "ended")
    return snap.source !== "week2" ? null : (
      <div className={box}>
        <h2>{t.end.later}</h2>
        <p className="mt-0.5">{snap.remembered.length ? <>{t.end.recall} {snap.remembered.map((p) => <mark key={p.entity} className="cc-mark id mr-1.5 whitespace-nowrap">{plain(p.entity)}</mark>)}</> : t.end.blank}</p>
      </div>
    );
  const b = snap.back;
  return (
    <div className={box} role="status">
      <p>
        {snap.source === "file" ? t.end.file : b ? t.end.week2(b.knew.accounts, b.forgot.accounts, snap.remembered.some((p) => p.kind === "device_farm")) : t.end.run(snap.known.length)}
        {b && b.knew.stolen > 0 && ` ${t.end.took(money(b.knew.stolen))}`}
      </p>
      {snap.source === "run" && (
        <button
          type="button"
          className="cc-btn mt-2.5"
          data-main
          onClick={async () => {
            await store.weekLater();
            await store.begin(!matchMedia("(prefers-reduced-motion: reduce)").matches);
          }}
        >
          {t.end.next}
        </button>
      )}
    </div>
  );
}
