// Vuelve a explicar las decisiones de la corrida oficial (mismas decisiones, misma conversación en Meko),
// con la guía de la base de conocimiento, y comprueba que cada traza quedó guardada.
// Uso: pnpm run:explain
import { readFileSync, writeFileSync } from "node:fs";
import { Explainer, EXPLAIN_MODEL } from "../src/lib/agents/explainer";
import { MekoMemory } from "../src/lib/agents/memory";
import type { Decision } from "../src/lib/agents/types";
import { generateDataset } from "../src/lib/data/generator";
import { guideTitle, type TraceMeta } from "../src/lib/agents/trace";
import { Meko } from "../src/lib/meko";

async function main() {
  const panel = JSON.parse(readFileSync("public/panel-data.json", "utf8"));
  const official = JSON.parse(readFileSync("results/seed42-meko.json", "utf8")) as { decisions: Decision[] };
  const ds = generateDataset({ seed: panel.seed });
  const conversationId = panel.source.conversationId as string;
  const meko = new Meko();
  const ex = new Explainer(undefined, meko, conversationId);

  const lines: string[] = [];
  const texts = new Map<number, string>();
  const meta = new Map<number, TraceMeta>();
  for (const d of official.decisions) {
    const e = ds.events[d.seq];
    const x = await ex.explain(e, d);
    texts.set(d.seq, x.text);
    meta.set(d.seq, { messageId: "", guide: guideTitle(x.knowledge), inputTokens: x.inputTokens, outputTokens: x.outputTokens, reportHash: x.reportHash });
    console.log(`#${d.seq} ${d.action} · guía ${x.knowledge.length} letras · ${x.inputTokens}+${x.outputTokens} tokens\n${x.text}\n`);
    const tag = e.attackId ? `ataque ${e.attackId}` : "evento legítimo (alerta falsa)";
    lines.push(`### #${d.seq} · ${d.action} · ${e.type} de ${e.userId} · ${tag}\n\n${x.text}\n\n<details><summary>Señales (${d.score} puntos)</summary>\n\n${d.reasons.map((r) => `- **${r.kind}** (+${r.points}) por *${r.agent}* en el evento #${r.fromSeq}: ${r.detail}`).join("\n")}\n\n</details>\n`);
  }

  // Meko escribe las trazas en segundo plano: se espera a que aparezcan todas antes de darlas por guardadas.
  let saved: { message_id: string; input: string; output: string }[] = [];
  const matches = () => official.decisions.filter((d) => saved.some((m) => m.output === `${d.action} · ${texts.get(d.seq)}`)).length;
  for (let i = 0; i < 20 && matches() < official.decisions.length; i++) {
    await new Promise((r) => setTimeout(r, 3000));
    const c = await meko.call<{ messages: typeof saved }>("conversation_get", { conversation_id: conversationId, agent_id: MekoMemory.AGENT_ID, include_messages: true, limit: 100 });
    saved = c.messages;
  }
  await meko.close();
  console.log(`Trazas en Meko: ${saved.length}; con el mismo texto que el panel: ${matches()} de ${official.decisions.length}`);
  if (matches() < official.decisions.length) throw new Error("Faltan trazas en Meko; no se actualizan los resultados.");

  for (const m of saved) {
    const x = meta.get(Number(m.input.match(/^Evento #(\d+)/)?.[1]));
    if (x) x.messageId = m.message_id;
  }
  for (const d of panel.shared.decisions) {
    d.explanation = texts.get(d.seq) ?? null;
    d.trace = meta.get(d.seq) ?? null;
  }
  panel.explainModel = EXPLAIN_MODEL;
  panel.explainTotals = ex.totals;
  writeFileSync("public/panel-data.json", JSON.stringify(panel));
  const traces = Object.fromEntries(meta);
  writeFileSync("results/seed42-traces.json", JSON.stringify({ conversationId, traces }, null, 2) + "\n");
  const t = ex.totals;
  const md = readFileSync("results/seed42-meko.md", "utf8").split("\n## Explicaciones del Investigador")[0];
  writeFileSync("results/seed42-meko.md", `${md}\n## Explicaciones del Investigador\n\nModelo \`openai/gpt-oss-20b\` en Groq · ${t.calls} explicaciones · ${t.inputTokens + t.outputTokens} tokens · ${t.kbSearches} búsquedas en la base de conocimiento · ${t.traces} trazas y ${t.artifacts} reportes guardados en Meko.\n\n${lines.join("\n")}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
