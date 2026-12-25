// ¿El resultado aguanta fuera de las semillas publicadas? Corre muchas semillas en local y compara tres sistemas.
// Uso: pnpm run:robustness [desde] [hasta] [--es]   (por defecto 301 a 500; la terminal sale en inglés y, con --es, en español)
import { writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { generateDataset } from "../src/lib/data/generator";
import { IsolatedMemory, LocalSharedMemory } from "../src/lib/agents/memory";
import { measure, type Metrics } from "../src/lib/agents/metrics";
import { runStream } from "../src/lib/agents/pipeline";
import { argsError, CLI, cliLang } from "../src/lib/cli-i18n";
import { money } from "../src/lib/format";

const KINDS = ["credential_stuffing", "impossible_travel", "device_farm", "full_ato", "low_and_slow"] as const;
const SYSTEMS = {
  silos: { label: "Silos, 2 h each", memory: () => new IsolatedMemory(), windowMs: undefined },
  silosLong: { label: "Silos, full 3 days each", memory: () => new IsolatedMemory(), windowMs: 72 * 3600_000 },
  shared: { label: "Shared memory, 2 h each", memory: () => new LocalSharedMemory(), windowMs: undefined },
};

const LANG = cliLang(process.argv.slice(2));
const T = CLI[LANG];
const R = T.robustness;

/** Lee y valida los argumentos antes de correr nada, igual que scripts/run.ts. */
function range(): [number, number] {
  const fail = (msg: string): never => {
    console.error(`${msg}\n${T.usage} pnpm run:robustness ${R.usage}`);
    process.exit(2);
  };
  let args: string[];
  try {
    args = parseArgs({ args: process.argv.slice(2), options: { es: { type: "boolean" } }, allowPositionals: true }).positionals;
  } catch (e) {
    return fail(argsError(e, LANG));
  }
  const [from, to] = [Number(args[0] ?? 301), Number(args[1] ?? 500)];
  if (args.length > 2 || args.some((a) => !/^\d+$/.test(a)) || from > to) fail(R.badRange);
  return [from, to];
}

async function main() {
  const [from, to] = range();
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
  const file = `results/robustness-${from}-${to}.json`;
  writeFileSync(file, JSON.stringify({ from, to, runs: n, meko: false, summary }, null, 2).replace(/\[[^[\]]*\]/g, (a) => a.replace(/\s+/g, "")) + "\n");

  // En la terminal, el resumen; el detalle por semilla (stolenBySeed) queda en el archivo.
  type Row = (typeof summary)[string];
  const row = (name: string, f: (s: Row) => string | number) => `| ${name} | ${Object.values(summary).map(f).join(" | ")} |`;
  const avg = (x: number) => String(Math.round(x * 1000) / 1000);
  const table = [
    `| ${R.metric} | ${Object.values(R.systems).join(" | ")} |`,
    "|---|---|---|---|",
    row(R.detected, (s) => avg(s.detected)),
    row(R.inTime, (s) => avg(s.stoppedInTime)),
    row(R.stolen, (s) => money(s.stolenMean)),
    row(R.stolenMax, (s) => money(s.stolenMax)),
    row(R.zeroStolen, (s) => R.of(s.runsWithZeroStolen, n)),
    row(R.falseAlerts, (s) => avg(s.falseAlerts)),
    row(R.falseBlocks, (s) => avg(s.falseBlocks)),
    row(R.frozenRuns, (s) => R.of(s.runsFreezingLegitUser, n)),
    `| **${R.byAttack}** | | | |`,
    ...KINDS.map((kind) => row(kind, (s) => R.of(s.stoppedByAttack[kind], n))),
  ];
  console.log(["", R.title(from, to, n), "", ...table, `→ ${file}`].join("\n"));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
