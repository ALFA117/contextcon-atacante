// Guarda en Meko (datapack de patrones) una traza por cada decisión de la semana 2 que usó un patrón recordado.
// Parte de las decisiones ya registradas en results/week2-seed<N>-meko.json. Uso: pnpm run:week2:traces [semilla]
import { readFileSync, writeFileSync } from "node:fs";
import { MekoMemory } from "../src/lib/agents/memory";
import type { Decision } from "../src/lib/agents/types";
import { weekTwo } from "../src/lib/agents/week2";
import { generateDataset } from "../src/lib/data/generator";
import { Meko } from "../src/lib/meko";

async function main() {
  const seed = Number(process.argv[2] ?? 7);
  const file = `results/week2-seed${seed}-meko.json`;
  const run = JSON.parse(readFileSync(file, "utf8")) as { patternsDatapackId: string; decisions: Decision[]; traces?: unknown };
  if (run.traces) throw new Error(`${file} ya tiene trazas; no se duplican.`);
  const ds = weekTwo(generateDataset({ seed: 42 }), seed);
  const meko = new Meko();
  const base = { datapack_id: run.patternsDatapackId, agent_id: MekoMemory.AGENT_ID };
  const { id } = await meko.call<{ id: string }>("conversation_create", { ...base, title: `Semana 2 (semilla ${seed}): decisiones con patrones recordados` });
  for (const d of run.decisions) {
    const e = ds.events[d.seq];
    await meko.call("conversation_add_message", {
      ...base,
      conversation_id: id,
      input: `Evento #${e.seq}: ${e.type} de la cuenta ${e.userId} desde ${e.city} (${e.country}), IP ${e.ip}, aparato ${e.deviceId}.`,
      output: `${d.action} con ${d.score} puntos.`,
      reasoning: d.reasons.map((r) => `+${r.points} ${r.kind} (${r.agent}, #${r.fromSeq}): ${r.detail}`).join(" "),
      metadata: JSON.stringify({ seq: d.seq, action: d.action, score: d.score }),
      seed: `semana2-${id}-${d.seq}`,
      plan: e.type === "login_fail" ? ["Bloquear la IP de origen.", "Bloquear la subred conocida."] : ["Congelar la cuenta antes de que salga dinero.", "Pedir verificación al titular."],
    });
  }
  let traces: Record<string, string> = {};
  for (let i = 0; i < 20 && Object.keys(traces).length < run.decisions.length; i++) {
    await new Promise((r) => setTimeout(r, 3000));
    const c = await meko.call<{ messages: { message_id: string; input: string }[] }>("conversation_get", { ...base, conversation_id: id, include_messages: true, limit: 100 });
    traces = Object.fromEntries(c.messages.map((m) => [m.input.match(/^Evento #(\d+)/)![1], m.message_id]));
  }
  await meko.close();
  if (Object.keys(traces).length < run.decisions.length) throw new Error("Faltan trazas en Meko.");
  writeFileSync(file, JSON.stringify({ ...run, traces: { conversationId: id, traces } }, null, 2) + "\n");
  console.log(`✓ ${Object.keys(traces).length} trazas de la semana 2 leídas de vuelta · conversación ${id}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
