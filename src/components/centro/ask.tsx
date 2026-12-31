"use client";

import { useState, type FormEvent } from "react";
import { ask, lookup, mostRemembered } from "@/lib/live/ask";
import { Digits } from "../ui";
import { useCentro } from "./context";
import { Entity } from "./entity";
import { clock, plain, span } from "./format";

const MAX = 12;
const STARTS = 30;

export function Ask() {
  const { t, lang, store, pick, look } = useCentro();
  // useCentro redibuja con cada foto nueva: la respuesta crece mientras corren los eventos.
  const [q, setQ] = useState("");
  const [missed, setMissed] = useState<{ q: string; starts: string[] } | null>(null);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!q.trim()) return;
    const { exact, starts } = lookup(store.session, q);
    const found = exact ?? (starts.length === 1 ? starts[0] : null);
    setMissed(found ? null : { q: q.trim(), starts });
    look(found, true);
  };
  // El dato elegido puede no haber aparecido todavía (por ejemplo, después de empezar de cero).
  const a = pick ? ask(store.session, pick) : null;
  const led = a?.cases.filter((c) => c.decision.action === "BLOCK" && c.status !== "released").length ?? 0;
  const top = mostRemembered(store.session, 6);
  const example = top[0] ? plain(top[0]) : null;
  return (
    <div className="cc-scroll px-4 pb-5 pt-3">
      <form onSubmit={submit} role="search" aria-label={t.ask.title}>
        <label htmlFor="cc-q" className="text-[14px] font-semibold">{t.ask.label}</label>
        <div className="mt-1.5 flex gap-2">
          <input id="cc-q" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" autoCapitalize="off" spellCheck={false} className="cc-field" />
          <button type="submit" className="cc-btn" data-main>{t.ask.submit}</button>
        </div>
        {top[0] && !pick && <p className="mini dim mt-1.5">{t.ask.try} <Entity id={top[0]} /></p>}
      </form>

      <div aria-live="polite">
        {missed && !pick && (missed.starts.length ? <List label={t.ask.many(missed.q, missed.starts.length, STARTS)} ids={missed.starts.slice(0, STARTS)} /> : <p className="mt-4">{/\d/.test(missed.q) ? t.ask.none(missed.q) : t.ask.vague(example)}</p>)}
        {a && (
          <section className="mt-4 border-t border-line-strong pt-3" aria-labelledby="cc-a">
            <h2 id="cc-a" tabIndex={-1} className="outline-none flex flex-wrap items-baseline gap-x-2 big">
              {t.ask.kind[a.kind]} <span className="font-mono">{plain(a.entity)}</span>
              {a.held && <span className="text-bad">{t.ask.held[a.kind]}</span>}
            </h2>
            <p className="mt-1.5">{a.signals.length ? t.ask.sum(a.signals.length, a.events, a.spanMs ? span(lang, a.spanMs) : null) : a.events ? t.ask.clean(a.events, a.stopped, a.onHold) : t.ask.none(plain(a.entity))}</p>
            {a.kind !== "user" && led > 0 && <p>{t.ask.led(led)}</p>}
            {a.users.length > 0 && <List label={t.ask.users} ids={a.users.map((u) => `user:${u}`)} />}
            {a.hubs.length > 0 && <List label={t.ask.hubs} ids={a.hubs} />}
            {a.signals.length > 0 && (
              <>
                <h3 className="mini font-normal dim mt-3">{t.ask.wrote}</h3>
                <ol className="mt-1 border-t border-line">
                  {a.signals.slice(0, MAX).map((s) => (
                    <li key={s.id} className={`grid grid-cols-[1fr_auto] gap-x-3 border-b border-line py-1.5 ${s.aside ? "dim line-through" : ""}`}>
                      <span>{t.signal[s.kind]}</span>
                      <span className="mini dim whitespace-nowrap"><Digits>{clock(lang, s.ts)}</Digits></span>
                      <span className="mini dim">
                        {t.agents.names[s.agent]}
                        {a.kind !== "user" && `, ${s.userId}`}
                        {s.aside && ` (${t.ask.aside})`}
                      </span>
                    </li>
                  ))}
                </ol>
                {a.signals.length > MAX && <p className="mini dim mt-2">{t.ask.more(a.signals.length - MAX)}</p>}
              </>
            )}
          </section>
        )}
      </div>

      <section className="mt-5 border-t border-line-strong pt-3" aria-labelledby="cc-top">
        <h2 id="cc-top">{t.ask.most}</h2>
        {top.length ? <p className="mt-2 flex flex-wrap gap-x-5 gap-y-2.5">{top.map((id) => <Entity key={id} id={id} />)}</p> : <p className="dim mt-1">{t.ask.empty}</p>}
      </section>
    </div>
  );
}

function List({ label, ids }: { label: string; ids: string[] }) {
  return (
    <>
      <h3 className="mini font-normal dim mt-3">{label}</h3>
      <p className="mt-1 flex flex-wrap gap-x-4 gap-y-2">{ids.map((id) => <Entity key={id} id={id} />)}</p>
    </>
  );
}
