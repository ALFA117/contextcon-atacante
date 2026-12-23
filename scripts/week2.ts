// Semana 2: la banda de la semana 1 vuelve. ¿Cuánto avanza si Meko recuerda sus patrones confirmados?
// Uso: pnpm run:week2 [semilla] [--meko]
import { readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { generateDataset } from "../src/lib/data/generator";
import { LocalSharedMemory, MekoMemory } from "../src/lib/agents/memory";
import { measure } from "../src/lib/agents/metrics";
import { runStream, type RunResult } from "../src/lib/agents/pipeline";
import { confirmPatterns, LocalPlaybook, MekoPlaybook, type Playbook } from "../src/lib/agents/playbook";
import { returnOutcome, weekTwo } from "../src/lib/agents/week2";
import { Meko } from "../src/lib/meko";

const USO = "Uso: pnpm run:week2 [semilla] [--meko]";

/** Lee y valida los argumentos antes de correr nada, igual que scripts/run.ts. */
function options() {
  const fail = (msg: string): never => {
    console.error(`${msg}\n${USO}`);
    process.exit(2);
  };
  let parsed;
  try {
    parsed = parseArgs({ args: process.argv.slice(2), options: { meko: { type: "boolean" } }, allowPositionals: true });
  } catch (e) {
    return fail((e as Error).message);
  }
  const { values, positionals } = parsed;
  if (positionals.length > 1) fail(`Solo se acepta una semilla y llegaron ${positionals.length}: ${positionals.join(" ")}.`);
  if (positionals[0] !== undefined && !/^\d+$/.test(positionals[0])) fail(`La semilla debe ser un número entero: ${positionals[0]}.`);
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
  if (meko && !pack) throw new Error("Falta MEKO_PATTERNS_DATAPACK_ID en .env.local");

  let playbook: Playbook = new LocalPlaybook(patterns);
  let learned = null;
  if (meko) {
    learned = await MekoPlaybook.learn(meko, pack, patterns, "Semana 1: patrones confirmados");
    console.log("Aprendido:", learned);
    playbook = await MekoPlaybook.open(meko, pack, `Semana 2 (semilla ${seed}): recordar a la banda`);
    console.log("Playbook abierto:", playbook.stats());
    if (playbook.stats().patterns === 0) throw new Error("El datapack de patrones no devolvió memorias colectivas.");
  }
  const memory = async (title: string) => (meko ? MekoMemory.open(meko, title) : new LocalSharedMemory());

  const remember = await runStream(ds, await memory(`Semana 2 con patrones (semilla ${seed})`), { playbook });
  console.log("con patrones:", returnOutcome(ds, remember), playbook.stats());
  const forget = await runStream(ds, await memory(`Semana 2 sin patrones (semilla ${seed})`));
  console.log("sin patrones:", returnOutcome(ds, forget));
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
  writeFileSync(`results/week2-seed${seed}-${meko ? "meko" : "local"}.json`, JSON.stringify(out, null, 2) + "\n");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
