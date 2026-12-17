// ¿El resultado aguanta fuera de las semillas publicadas? Corre muchas semillas en local y compara tres sistemas.
// Uso: pnpm run:robustness [desde] [hasta]   (por defecto 301 a 500)
import { writeFileSync } from "node:fs";
import { generateDataset } from "../src/lib/data/generator";
import { IsolatedMemory, LocalSharedMemory } from "../src/lib/agents/memory";
import { measure, type Metrics } from "../src/lib/agents/metrics";
import { runStream } from "../src/lib/agents/pipeline";

const KINDS = ["credential_stuffing", "impossible_travel", "device_farm", "full_ato", "low_and_slow"] as const;
const SYSTEMS = {
  silos: { label: "Silos, 2 h each", memory: () => new IsolatedMemory(), windowMs: undefined },
  silosLong: { label: "Silos, full 3 days each", memory: () => new IsolatedMemory(), windowMs: 72 * 3600_000 },
  shared: { label: "Shared memory, 2 h each", memory: () => new LocalSharedMemory(), windowMs: undefined },
};

async function main() {
  const [from, to] = [Number(process.argv[2] ?? 301), Number(process.argv[3] ?? 500)];
  const runs: Record<string, Metrics[]> = { silos: [], silosLong: [], shared: [] };
  for (let seed = from; seed <= to; seed++) {
    const ds = generateDataset({ seed });
    for (const [k, s] of Object.entries(SYSTEMS)) runs[k].push(measure(ds, await runStream(ds, s.memory(), { windowMs: s.windowMs })));
  }
  const n = to - from + 1;
  const mean = (ms: Metrics[], f: (m: Metrics) => number) => ms.reduce((a, m) => a + f(m), 0) / n;
  const summary = Object.fromEntries(
    Object.entries(SYSTEMS).map(([k, s]) => {
      const ms = runs[k];
      return [k, {
        label: s.label,
        detected: mean(ms, (m) => m.caught),
        stoppedInTime: mean(ms, (m) => m.blockedInTime),
        stolenMean: Math.round(mean(ms, (m) => m.stolen)),
        stolenBySeed: ms.map((m) => m.stolen),
        stolenMax: Math.max(...ms.map((m) => m.stolen)),
        runsWithZeroStolen: ms.filter((m) => m.stolen === 0).length,
        falseAlerts: mean(ms, (m) => m.falseAlerts),
        falseBlocks: mean(ms, (m) => m.falseBlocks),
        runsFreezingLegitUser: ms.filter((m) => m.legitUsersFrozen > 0).length,
        stoppedByAttack: Object.fromEntries(KINDS.map((kind) => [kind, ms.filter((m) => m.attacks.find((a) => a.kind === kind)!.blockedBeforeDamage).length])),
      }];
    }),
  );
  writeFileSync(`results/robustness-${from}-${to}.json`, JSON.stringify({ from, to, runs: n, meko: false, summary }, null, 2).replace(/\[[^[\]]*\]/g, (a) => a.replace(/\s+/g, "")) + "\n");
  console.log(JSON.stringify(summary, null, 1));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
