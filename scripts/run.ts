// Corre el flujo sin memoria compartida y con ella, y compara.
// Uso: pnpm run:compare [semilla] [--meko] [--limit N]
import { writeFileSync, mkdirSync } from "node:fs";
import { generateDataset } from "../src/lib/data/generator";
import { IsolatedMemory, LocalSharedMemory, MekoMemory, type SignalMemory } from "../src/lib/agents/memory";
import { runStream } from "../src/lib/agents/pipeline";
import { compareTable, measure } from "../src/lib/agents/metrics";
import { Meko } from "../src/lib/meko";

async function main() {
  const args = process.argv.slice(2);
  const seed = Number(args.find((a) => /^\d+$/.test(a)) ?? 42);
  const useMeko = args.includes("--meko");
  const li = args.indexOf("--limit");
  const limit = li >= 0 ? Number(args[li + 1]) : undefined;
  const ds = generateDataset({ seed });

  const isolated = await runStream(ds, new IsolatedMemory(), { limit });
  const shared: SignalMemory = useMeko
    ? await MekoMemory.open(new Meko(), `Corrida semilla ${seed}${limit ? ` (${limit} eventos)` : ""}`)
    : new LocalSharedMemory();
  const withMemory = await runStream(ds, shared, { limit });
  await shared.close();

  const a = measure(ds, isolated);
  const b = measure(ds, withMemory);
  const table = compareTable(a, b);
  console.log(`\nSemilla ${seed} · ${limit ?? ds.events.length} eventos\n`);
  console.log(table);
  console.log(`\nTiempo: ${a.label} ${a.ms} ms · ${b.label} ${b.ms} ms`);

  mkdirSync("results", { recursive: true });
  const tag = `seed${seed}-${useMeko ? "meko" : "local"}${limit ? `-${limit}` : ""}`;
  writeFileSync(`results/${tag}.md`, `# Semilla ${seed}\n\n${table}\n`);
  writeFileSync(
    `results/${tag}.json`,
    JSON.stringify({ isolated: a, shared: b, decisions: withMemory.decisions.filter((d) => d.action !== "ALLOW") }, null, 2),
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
