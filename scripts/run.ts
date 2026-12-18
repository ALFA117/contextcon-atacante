// Corre el flujo sin memoria compartida y con ella, y compara.
// Uso: pnpm run:compare [semilla] [--meko] [--explain] [--panel] [--out archivo.json] [--limit N]
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { generateDataset } from "../src/lib/data/generator";
import { IsolatedMemory, LocalSharedMemory, MekoMemory, type SignalMemory } from "../src/lib/agents/memory";
import { runStream } from "../src/lib/agents/pipeline";
import { compareTable, measure } from "../src/lib/agents/metrics";
import { Meko } from "../src/lib/meko";
import { Explainer } from "../src/lib/agents/explainer";

async function main() {
  const args = process.argv.slice(2);
  const seed = Number(args.find((a) => /^\d+$/.test(a)) ?? 42);
  const useMeko = args.includes("--meko");
  const explain = args.includes("--explain");
  const panel = args.includes("--panel");
  const li = args.indexOf("--limit");
  const limit = li >= 0 ? Number(args[li + 1]) : undefined;
  const oi = args.indexOf("--out");
  const out = oi >= 0 ? args[oi + 1] : "public/panel-data.json";
  const ds = generateDataset({ seed });

  const isolated = await runStream(ds, new IsolatedMemory(), { limit });
  const shared: SignalMemory = useMeko
    ? await MekoMemory.open(new Meko(), `Corrida semilla ${seed}${limit ? ` (${limit} eventos)` : ""}`)
    : new LocalSharedMemory();
  const withMemory = await runStream(ds, shared, { limit });

  // El Investigador explica cada alerta y bloqueo, y deja la traza en Meko.
  let explained = "";
  let explainTotals: Explainer["totals"] | null = null;
  const explanations: Record<number, string> = {};
  if (explain) {
    const ex = shared instanceof MekoMemory ? new Explainer(undefined, shared.meko, shared.runId) : new Explainer();
    const flagged = withMemory.decisions.filter((d) => d.action !== "ALLOW");
    const lines: string[] = [];
    for (const d of flagged) {
      const e = ds.events[d.seq];
      const x = await ex.explain(e, d);
      explanations[d.seq] = x.text;
      const tag = e.attackId ? `ataque ${e.attackId}` : "evento legítimo (alerta falsa)";
      lines.push(`### #${d.seq} · ${d.action} · ${e.type} de ${e.userId} · ${tag}\n\n${x.text}\n\n<details><summary>Señales (${d.score} puntos)</summary>\n\n${d.reasons.map((r) => `- **${r.kind}** (+${r.points}) por *${r.agent}* en el evento #${r.fromSeq}: ${r.detail}`).join("\n")}\n\n</details>\n`);
      console.log(`  explicado #${d.seq} (${x.inputTokens}+${x.outputTokens} tokens, ${x.ms} ms)`);
    }
    explained = lines.join("\n");
    explainTotals = ex.totals;
  }
  await shared.close();

  const a = measure(ds, isolated);
  const b = measure(ds, withMemory);
  const table = compareTable(a, b);
  console.log(`\nSemilla ${seed} · ${limit ?? ds.events.length} eventos\n`);
  console.log(table);
  console.log(`\nTiempo: ${a.label} ${a.ms} ms · ${b.label} ${b.ms} ms`);

  mkdirSync("results", { recursive: true });
  const tag = `seed${seed}-${useMeko ? "meko" : "local"}${limit ? `-${limit}` : ""}`;
  const runInfo = shared instanceof MekoMemory ? `\nCorrida en Meko: conversación \`${shared.runId}\` del datapack \`${process.env.MEKO_DATAPACK_ID}\`.\n` : "";
  const explainInfo = explainTotals
    ? `\n## Explicaciones del Investigador\n\nModelo \`openai/gpt-oss-20b\` en Groq · ${explainTotals.calls} explicaciones · ${explainTotals.inputTokens + explainTotals.outputTokens} tokens · ${explainTotals.kbSearches} búsquedas en la base de conocimiento · ${explainTotals.traces} trazas y ${explainTotals.artifacts} reportes guardados en Meko.\n\n${explained}`
    : "";
  writeFileSync(`results/${tag}.md`, `# Semilla ${seed}\n${runInfo}\n${table}\n${explainInfo}`);
  if (panel) {
    const compactRun = (run: typeof isolated, m: typeof a) => ({
      label: m.label,
      metrics: m,
      prevented: [...run.prevented],
      signals: run.signals.map((s) => [s.seq, s.kind, s.agent, s.severity, s.entities]),
      decisions: run.decisions
        .filter((d) => d.action !== "ALLOW")
        .map((d) => ({ seq: d.seq, action: d.action, score: d.score, reasons: d.reasons, memoryHits: d.memoryHits, explanation: explanations[d.seq] ?? null })),
    });
    const data = {
      seed,
      source: shared instanceof MekoMemory ? { meko: true, conversationId: shared.runId, datapackId: process.env.MEKO_DATAPACK_ID } : { meko: false },
      explainModel: explain ? "openai/gpt-oss-20b" : null,
      explainTotals,
      events: (limit ? ds.events.slice(0, limit) : ds.events).map((e) => [e.seq, e.ts, e.userId, e.type, e.city, e.country, e.ip, e.deviceId, e.amount ?? 0, e.attackId]),
      attacks: ds.attacks,
      isolated: compactRun(isolated, a),
      shared: compactRun(withMemory, b),
    };
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, JSON.stringify(data));
    console.log(`Datos del panel → ${out}`);
  }
  writeFileSync(
    `results/${tag}.json`,
    JSON.stringify({ isolated: a, shared: b, decisions: withMemory.decisions.filter((d) => d.action !== "ALLOW") }, null, 2),
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
