// Semana 2: la banda de la semana 1 vuelve. ¿Cuánto avanza si Meko recuerda sus patrones confirmados?
// Uso: pnpm run:week2 [semilla] [--meko] [--es]   (la terminal sale en inglés; con --es, en español)
import { readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { generateDataset } from "../src/lib/data/generator";
import { LocalSharedMemory, MekoMemory } from "../src/lib/agents/memory";
import { measure } from "../src/lib/agents/metrics";
import { runStream, type RunResult } from "../src/lib/agents/pipeline";
import { confirmPatterns, LocalPlaybook, MekoPlaybook, type Playbook } from "../src/lib/agents/playbook";
import { returnOutcome, weekTwo } from "../src/lib/agents/week2";
import { argsError, CLI, cliLang } from "../src/lib/cli-i18n";
import { money } from "../src/lib/format";
import { Meko } from "../src/lib/meko";

const LANG = cliLang(process.argv.slice(2));
const T = CLI[LANG];
const W = T.week2;
const USAGE = `${T.usage} pnpm run:week2 ${W.usage}`;

/** Lee y valida los argumentos antes de correr nada, igual que scripts/run.ts. */
function options() {
  const fail = (msg: string): never => {
    console.error(`${msg}\n${USAGE}`);
    process.exit(2);
  };
  let parsed;
  try {
    parsed = parseArgs({ args: process.argv.slice(2), options: { meko: { type: "boolean" }, es: { type: "boolean" } }, allowPositionals: true });
  } catch (e) {
    return fail(argsError(e, LANG));
  }
  const { values, positionals } = parsed;
  if (positionals.length > 1) fail(T.oneSeed(positionals.length, positionals.join(" ")));
  if (positionals[0] !== undefined && !/^\d+$/.test(positionals[0])) fail(T.badSeed(positionals[0]));
  return { seed: Number(positionals[0] ?? 7), useMeko: values.meko ?? false };
}

async function main() {
  const { seed, useMeko } = options();
  const week1 = generateDataset({ seed: 42 });
  // Los patrones salen de las decisiones de la corrida oficial de la semana 1 (en Meko).
  const official = JSON.parse(readFileSync("results/seed42-meko.json", "utf8")) as Pick<RunResult, "decisions">;
  const patterns = confirmPatterns(week1, official, "semana 1");
  const ds = weekTwo(week1, seed);

  const meko = useMeko ? new Meko() : null;
  const pack = process.env.MEKO_PATTERNS_DATAPACK_ID ?? "";
  if (meko && !pack) throw new Error(W.noPack);

  let playbook: Playbook = new LocalPlaybook(patterns);
  let learned = null;
  if (meko) {
    learned = await MekoPlaybook.learn(meko, pack, patterns, "Semana 1: patrones confirmados");
    console.log(W.learned, learned);
    playbook = await MekoPlaybook.open(meko, pack, `Semana 2 (semilla ${seed}): recordar a la banda`);
    console.log(W.opened, playbook.stats());
    if (playbook.stats().patterns === 0) throw new Error(W.noPatterns);
  }
  const memory = async (title: string) => (meko ? MekoMemory.open(meko, title) : new LocalSharedMemory());

  const remember = await runStream(ds, await memory(`Semana 2 con patrones (semilla ${seed})`), { playbook });
  const forget = await runStream(ds, await memory(`Semana 2 sin patrones (semilla ${seed})`));
  await meko?.close();

  const side = (run: RunResult) => {
    const m = measure(ds, run);
    return { ...returnOutcome(ds, run), stolen: m.stolen, falseAlerts: m.falseAlerts, falseBlocks: m.falseBlocks, memoryReads: m.memoryReads };
  };
  const out = {
    seed,
    meko: !!meko,
    patternsDatapackId: meko ? pack : null,
    learned,
    playbook: playbook.stats(),
    patterns: patterns.map(({ kind, entity, seq }) => ({ kind, entity, seq })),
    forget: side(forget),
    remember: side(remember),
    decisions: remember.decisions.filter((d) => d.reasons.some((r) => r.kind === "known_pattern")),
  };
  const file = `results/week2-seed${seed}-${meko ? "meko" : "local"}.json`;
  writeFileSync(file, JSON.stringify(out, null, 2) + "\n");

  const { forget: a, remember: b } = out;
  const rows: [string, string | number, string | number][] = [
    [W.farmEntered, a.farmAccountsEntered, b.farmAccountsEntered],
    [W.slowAttempts, a.slowAttempts, b.slowAttempts],
    [W.farmFirstBlock, a.farmFirstBlock ?? W.never, b.farmFirstBlock ?? W.never],
    [W.stolen, money(a.stolen), money(b.stolen)],
    [W.falseAlerts, a.falseAlerts, b.falseAlerts],
    [W.falseBlocks, a.falseBlocks, b.falseBlocks],
    [W.reads, a.memoryReads, b.memoryReads],
  ];
  const table = [`| ${W.metric} | ${W.forget} | ${W.remember} |`, "|---|---|---|", ...rows.map((r) => `| ${r.join(" | ")} |`)];
  console.log(["", W.title(seed), "", ...table, "", W.playbook(out.playbook), `→ ${file}`].join("\n"));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
