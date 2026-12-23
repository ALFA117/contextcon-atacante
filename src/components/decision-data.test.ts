import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { allowedOf, attackStop, guideQuery, preventions, recallOf, verdictOf } from "./decision-data";
import type { PanelData } from "./panel-data";

// Lo que el panel reconstruye en el navegador debe dar lo mismo que lo grabado: si una regla cambia, esto falla.
const load = (f: string) => JSON.parse(readFileSync(f, "utf8")) as PanelData;
const s42 = load("public/panel-data.json");
const locals = [load("public/runs/seed-7.json"), load("public/runs/seed-1337.json")];
const runsOf = (d: PanelData) => [d.isolated, d.shared];

describe("reconstrucción del panel", () => {
  it("ninguna corrida del panel trae un patrón conocido (preventions no sabría qué subred bloquea)", () => {
    for (const d of [s42, ...locals])
      for (const run of runsOf(d)) {
        const reasons = [...run.decisions.flatMap((x) => x.reasons), ...(run.allowed ?? []).flatMap(([, , r]) => r)];
        expect(reasons.filter((r) => r.kind === "known_pattern")).toEqual([]);
      }
  });

  it("los eventos impedidos salen de los bloqueos, igual que en pipeline.ts", () => {
    for (const d of [s42, ...locals])
      for (const run of runsOf(d)) {
        const by = preventions(d, run);
        expect([...by.keys()]).toEqual([...run.prevented].sort((a, b) => a - b));
        // Cada evento impedido apunta a un bloqueo que ocurrió antes o en ese mismo evento.
        for (const [seq, p] of by) expect(run.decisions.some((x) => x.seq === p.by && x.action === "BLOCK" && x.seq <= seq)).toBe(true);
      }
  });

  it("semilla 42: las memorias reconstruidas cuadran con memoryHits salvo en #1653, donde faltó #347", () => {
    const rows = s42.shared.decisions.map((d) => [d.seq, recallOf(s42, d)] as const);
    for (const [, r] of rows) expect(r.unknown).toBe(false);
    const off = rows.filter(([, r]) => r.total !== r.memories.length);
    expect(off.map(([seq, r]) => [seq, r.total, r.memories.length, r.missing.map((m) => [m.seq, m.kind]), r.missingAddedNothing])).toEqual([[1653, 9, 8, [[347, "account_change"]], true]]);
    for (const [seq, r] of rows) expect(r.memories.length).toBe(s42.shared.decisions.find((x) => x.seq === seq)!.memoryHits);
    // En #313 recordó los 4 fallos desde la misma IP, pero ninguno sumó: foreign_fail cuenta una vez y gana el del evento.
    const r313 = rows.find(([seq]) => seq === 313)![1];
    expect([r313.memories.map((m) => m.seq), r313.memories.some((m) => m.counted)]).toEqual([[308, 309, 310, 311], false]);
  });

  it("corridas locales: la memoria local devuelve todo, así que nunca falta nada", () => {
    for (const d of locals)
      for (const x of d.shared.decisions) {
        const r = recallOf(d, x);
        expect([x.seq, r.total, r.missing.length]).toEqual([x.seq, x.memoryHits, 0]);
      }
  });

  it("semilla 42: 7 búsquedas en la guía para 12 decisiones; las demás reutilizan una consulta", () => {
    const own = s42.shared.decisions.filter((d) => guideQuery(s42, d).reusedFrom === null);
    expect(own.length).toBe(s42.explainTotals!.kbSearches);
  });

  it("semilla 42: 59 ALLOW reconstruidos de 91 (58 con 1 punto y #1369 con 2); #1123, Madrid, solo suma foreign_login", () => {
    const a = allowedOf(s42);
    expect([a.rebuilt, a.items.length, a.total]).toEqual([true, 59, 91]);
    expect(a.items.filter((x) => x.score !== 1).map((x) => [x.seq, x.score])).toEqual([[1369, 2]]);
    expect(a.items.find((x) => x.seq === 1123)!.reasons.map((r) => [r.kind, r.points, r.fromSeq])).toEqual([["foreign_login", 1, 1123]]);
  });

  it("corridas locales: rehacer los ALLOW con las reglas da lo mismo que lo grabado", () => {
    for (const d of locals) {
      const rebuilt = allowedOf({ ...d, shared: { ...d.shared, allowed: undefined } });
      const real = new Map(d.shared.allowed!.map(([seq, points, reasons]) => [seq, [points, reasons.map((r) => [r.kind, r.points, r.agent, r.fromSeq])]]));
      expect(rebuilt.items.length).toBeGreaterThan(40);
      for (const x of rebuilt.items) expect([x.seq, x.score, x.reasons.map((r) => [r.kind, r.points, r.agent, r.fromSeq])]).toEqual([x.seq, ...real.get(x.seq)!]);
    }
  });

  it("semilla 42: 34 eventos sin señal propia dependieron solo de la memoria (lo que mide `pnpm run:recall`)", () => {
    const by = preventions(s42, s42.shared);
    const visible = new Set([...s42.shared.decisions.map((d) => d.seq), ...allowedOf(s42).items.map((a) => a.seq)]);
    const kinds = s42.events.filter((e) => !visible.has(e[0])).map((e) => verdictOf(s42, by, e[0]).kind);
    expect(kinds.filter((k) => k === "memoryOnly").length).toBe(34);
    expect(verdictOf(s42, by, 1657)).toEqual({ kind: "prevented", by: 1653, via: "user" });
  });

  it("semilla 42: el bloqueo que frenó cada retiro y los pasos del atacante (los de golden.test.ts)", () => {
    const by = preventions(s42, s42.shared);
    const stops = s42.attacks.map((a) => attackStop(s42, s42.shared, by, a));
    expect(stops.map((s) => s?.decisive)).toEqual([313, 719, 676, 1370, 1653]);
    expect(stops.map((s) => s?.steps)).toEqual([12, 2, 1, 2, 1]);
    expect(stops[4]!.first).toBe(456);
    // Solos: la granja, el phishing y la campaña lenta roban, así que no hay bloqueo que los frene.
    const iso = preventions(s42, s42.isolated);
    expect(s42.attacks.map((a) => attackStop(s42, s42.isolated, iso, a)?.decisive ?? null)).toEqual([313, 719, null, null, null]);
  });
});
