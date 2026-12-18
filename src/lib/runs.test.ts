import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { PanelData } from "@/components/panel-data";
import { DICT, forRun } from "./i18n";

const load = (f: string) => JSON.parse(readFileSync(f, "utf8")) as PanelData;

describe("corridas del selector", () => {
  it("las corridas locales coinciden con lo publicado en el README", () => {
    const s7 = load("public/runs/seed-7.json");
    const s1337 = load("public/runs/seed-1337.json");
    expect([s7.seed, s7.source.meko, s7.shared.metrics.blockedInTime, s7.shared.metrics.stolen, s7.shared.metrics.falseAlerts]).toEqual([7, false, 5, 0, 1]);
    expect([s1337.seed, s1337.source.meko, s1337.shared.metrics.blockedInTime, s1337.shared.metrics.stolen, s1337.shared.metrics.falseAlerts]).toEqual([1337, false, 4, 4500, 8]);
    expect(s7.isolated.metrics.blockedInTime).toBe(2);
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
