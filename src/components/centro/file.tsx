"use client";

import { ChevronDown } from "lucide-react";
import { useRef, useState, type DragEvent } from "react";
import { HOME_COUNTRY } from "@/lib/agents/constants";
import { useCentro } from "./context";

const MAX_MB = 8;
const MAX_EVENTS = 20_000;
const COUNTRIES = ["MX", "AR", "BO", "BR", "CA", "CL", "CO", "CR", "DE", "DO", "EC", "ES", "FR", "GB", "GT", "HN", "IN", "IT", "NI", "PA", "PE", "PT", "PY", "SV", "US", "UY", "VE"];

/** Lee los eventos en el navegador, con el mismo lector que la terminal. */
export function EventsFilePanel() {
  const { t, lang, store, snap, setView, focusNext } = useCentro();
  const input = useRef<HTMLInputElement>(null);
  const [country, setCountry] = useState<string>(HOME_COUNTRY);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ text: string; warnings: string[]; labeled: boolean } | null>(null);
  const [over, setOver] = useState(false);
  const last = useRef<{ name: string; raw: unknown } | null>(null);

  const read = async (name: string, raw: unknown, home: string) => {
    const { parseEvents, EventsFileError } = await import("@/lib/data/events-file");
    try {
      const f = parseEvents(raw, { homeCountry: home });
      if (f.events.length > MAX_EVENTS) return fail(t.file.tooMany(f.events.length.toLocaleString("en-US"), MAX_EVENTS.toLocaleString("en-US")));
      await store.load(f.events, f.labeled, home);
      last.current = { name, raw };
      setError(null);
      setDone({ text: t.file.loaded(name, f.events.length, new Set(f.events.map((e) => e.userId)).size), warnings: f.warningsIn(lang), labeled: f.labeled });
    } catch (e) {
      fail(e instanceof EventsFileError ? e.in(lang) : t.file.unread);
    }
  };
  const fail = (text: string) => setError(text); // el archivo que ya estaba corriendo sigue ahí
  const take = async (file: File | undefined) => {
    setOver(false);
    if (!file) return;
    if (file.size > MAX_MB * 1024 * 1024) return fail(t.file.tooBig(Math.ceil(file.size / 1024 / 1024), MAX_MB));
    let text: string;
    try {
      text = await file.text();
    } catch {
      return fail(t.file.unread);
    }
    let raw: unknown;
    try {
      raw = JSON.parse(text.replace(/^\uFEFF/, ""));
    } catch {
      return fail(t.file.notJson);
    }
    await read(file.name, raw, country);
  };
  const sample = async (id: "attack" | "family") => {
    try {
      const m = id === "attack" ? await import("../../../examples/eventos-ejemplo.json") : await import("../../../examples/familia-tableta.json");
      setCountry("MX");
      await read(id === "attack" ? "eventos-ejemplo.json" : "familia-tableta.json", m.default, "MX");
    } catch {
      fail(t.file.unread);
    }
  };
  const drag = (on: boolean) => (e: DragEvent) => (e.preventDefault(), setOver(on));
  const names = new Intl.DisplayNames(lang, { type: "region" });

  return (
    <div className="cc-scroll px-4 pb-5 pt-3">
      <h2 id="cc-archivo" tabIndex={-1} className="outline-none">{t.file.title}</h2>
      <p className="mt-1">{t.file.lead}</p>
      <div className="mt-3">
        <label htmlFor="cc-pais" className="font-semibold">{t.file.country}</label>
        <div className="cc-pick relative mt-1.5">
        <select
          id="cc-pais"
          value={country}
          aria-describedby="cc-pais-hint"
          onChange={(e) => {
            setCountry(e.target.value);
            if (last.current && done && snap.source === "file") void read(last.current.name, last.current.raw, e.target.value);
          }}
          className="cc-field"
        >
          {COUNTRIES.map((c) => <option key={c} value={c}>{names.of(c)}</option>)}
        </select>
        <ChevronDown aria-hidden className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2" strokeWidth={2} />
        </div>
        <p id="cc-pais-hint" className="mini dim mt-1">{t.file.countryHint}</p>
      </div>
      <div
        onDragOver={drag(true)}
        onDragLeave={drag(false)}
        onDrop={(e) => (e.preventDefault(), void take(e.dataTransfer.files[0]))}
        className={`mt-3 rounded-[6px] border px-4 py-5 text-center ${over ? "border-ink bg-surface" : "border-line-strong"}`}
      >
        <p className="dim max-sm:hidden">{t.file.drop}</p>
        <button type="button" className="cc-btn sm:mt-2.5" onClick={() => input.current?.click()}>{t.file.pick}</button>
        <input ref={input} type="file" accept=".json,application/json" aria-label={t.file.pick} tabIndex={-1} className="sr-only" onChange={(e) => (void take(e.target.files?.[0]), (e.target.value = ""))} />
      </div>
      {error && <p role="alert" className="mt-3 whitespace-pre-wrap break-words border-l-2 border-bad pl-3 text-bad">{error}</p>}
      {done && snap.source === "file" && (
        <div role="status" className="mt-3 border-t border-line-strong pt-3">
          <p>{done.text}</p>
          {!done.labeled && <p className="dim mt-1">{t.file.unlabeled}</p>}
          {done.warnings.map((w) => <p key={w} className="mt-1 text-warn">{w}</p>)}
          {snap.status === "idle" && <button type="button" className="cc-btn mt-3" data-main onClick={() => (store.play(), setView("cases"), focusNext("cc-casos"))}>{t.file.run}</button>}
          <button type="button" className="cc-btn mt-3 max-w-full" data-plain onClick={() => (setDone(null), setError(null), focusNext("cc-archivo"), void store.example())}>{t.file.example}</button>
        </div>
      )}
      <p className="mini dim mt-4">{t.file.samples}</p>
      <div className="mt-1.5 flex flex-wrap gap-2">
        <button type="button" className="cc-btn" onClick={() => sample("attack")}>{t.file.sample.attack}</button>
        <button type="button" className="cc-btn" onClick={() => sample("family")}>{t.file.sample.family}</button>
      </div>
      <details className="cc-more mt-4">
        <summary className="flex min-h-11 cursor-pointer items-center gap-1.5 font-semibold xl:min-h-8">{t.file.format} <ChevronDown aria-hidden className="size-4" strokeWidth={2} /></summary>
        <p className="mt-1">{t.file.fields}</p>
      </details>
    </div>
  );
}
