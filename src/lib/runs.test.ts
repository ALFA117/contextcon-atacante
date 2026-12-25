import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { PanelData } from "@/components/panel-data";
import { IsolatedMemory, LocalSharedMemory } from "./agents/memory";
import { measure } from "./agents/metrics";
import { runStream } from "./agents/pipeline";
import { generateDataset } from "./data/generator";
import { DICT, forRun } from "./i18n";
import { toPanelData } from "./panel-format";

const load = (f: string) => JSON.parse(readFileSync(f, "utf8")) as PanelData;

/** Lo mismo que escribe `pnpm run:compare N --panel --out public/runs/seed-N.json`, sin los ms (cambian en cada corrida). */
async function regenerate(seed: number) {
  const ds = generateDataset({ seed });
  const isolated = await runStream(ds, new IsolatedMemory());
  const shared = await runStream(ds, new LocalSharedMemory());
  const data = toPanelData({ ds, isolated: [isolated, measure(ds, isolated)], shared: [shared, measure(ds, shared)], source: { meko: false }, explainModel: null, explainTotals: null });
  return withoutMs(JSON.parse(JSON.stringify(data)) as PanelData);
}

function withoutMs(d: PanelData) {
  d.isolated.metrics.ms = 0;
  d.shared.metrics.ms = 0;
  return d;
}

describe("corridas del selector", () => {
  it("las corridas locales coinciden con lo publicado en el README", () => {
    const s7 = load("public/runs/seed-7.json");
    const s1337 = load("public/runs/seed-1337.json");
    expect([s7.seed, s7.source.meko, s7.shared.metrics.blockedInTime, s7.shared.metrics.stolen, s7.shared.metrics.falseAlerts]).toEqual([7, false, 5, 0, 1]);
    expect([s1337.seed, s1337.source.meko, s1337.shared.metrics.blockedInTime, s1337.shared.metrics.stolen, s1337.shared.metrics.falseAlerts]).toEqual([1337, false, 4, 4500, 3]);
    expect(s7.isolated.metrics.blockedInTime).toBe(2);
  });

  it.each([7, 1337])("public/runs/seed-%i.json sale tal cual del código actual", async (seed) => {
    const published = withoutMs(load(`public/runs/seed-${seed}.json`));
    expect(await regenerate(seed)).toEqual(published);
    // Cada decisión está una sola vez: las ALLOW en `allowed`, las alertas y bloqueos en `decisions`.
    for (const run of [published.isolated, published.shared]) {
      expect(run.allowed!.length + run.decisions.length).toBe(run.metrics.decisions);
      for (const [seq, score, reasons] of run.allowed!) expect([typeof seq, score < 3, Array.isArray(reasons)]).toEqual(["number", true, true]);
    }
  });

  it("la corrida 42 es la real en Meko", () => {
    const s42 = load("public/panel-data.json");
    expect([s42.seed, s42.source.meko, s42.shared.metrics.stolen]).toEqual([42, true, 0]);
  });

  it("una corrida local no dice Meko en el tablero", () => {
    for (const t of [DICT.es, DICT.en]) {
      const l = forRun(t, false);
      const texts = [l.side.meko, l.player.legendBlock, l.attacks.meko, l.attacks.legendBlock, l.decisions.remembered, l.graph.remembered, l.toast.meko];
      for (const x of texts) expect(x).not.toMatch(/Meko/);
      expect(forRun(t, true)).toBe(t);
    }
  });
});
