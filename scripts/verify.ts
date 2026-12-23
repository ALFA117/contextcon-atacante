// Comprueba contra Meko las cifras que publicamos. No escribe ni gasta búsquedas. Uso: pnpm verify:meko
// Los tokens son la excepción: se registran en Meko con track_token_usage, pero ninguna herramienta del MCP los devuelve.
// Esa línea solo compara nuestros dos registros locales (las trazas y el total del panel).
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import type { Decision } from "../src/lib/agents/types";
import type { TraceMeta } from "../src/lib/agents/trace";
import { Meko, MEKO_AGENT_ID } from "../src/lib/meko";

const read = (p: string) => JSON.parse(readFileSync(p, "utf8"));
const plain = (id: string) => id.replaceAll("-", "");

async function main() {
  const panel = read("public/panel-data.json");
  const official = read("results/seed42-meko.json") as { decisions: Decision[]; shared: { memoryWrites: number } };
  const { conversationId, traces } = read("results/seed42-traces.json") as { conversationId: string; traces: Record<string, TraceMeta> };
  const week2 = read("results/week2-seed7-meko.json");
  const meko = new Meko();
  const agent = { agent_id: MEKO_AGENT_ID };
  let failed = 0;
  const check = (label: string, got: number, want: number) => {
    const ok = got === want;
    if (!ok) failed++;
    console.log(`${ok ? "✓" : "✗"} ${label}: ${got} de ${want}`);
  };

  let signals = 0;
  for (let page = 1, pages = 1; page <= pages; page++) {
    const r = await meko.call<{ total_pages: number; memories: { conversation_id: string }[] }>("memory_get_all", { ...agent, conversation_id: conversationId, page, page_size: 100 });
    pages = r.total_pages;
    signals += r.memories.filter((m) => plain(m.conversation_id) === conversationId).length;
  }
  check("Señales de la corrida oficial", signals, official.shared.memoryWrites);

  const conv = await meko.call<{ messages: { message_id: string; output: string }[] }>("conversation_get", { ...agent, conversation_id: conversationId, include_messages: true, limit: 100 });
  const outputs = new Map(conv.messages.map((m) => [m.message_id, m.output]));
  const shown = panel.shared.decisions as { seq: number; action: string; explanation: string }[];
  check("Trazas con el mismo texto que la demo", shown.filter((d) => outputs.get(traces[d.seq].messageId) === `${d.action} · ${d.explanation}`).length, official.decisions.length);

  const hashes = Object.values(traces).flatMap((t) => t.reportHash ?? []);
  let reports = 0;
  for (const content_hash of hashes) {
    const a = await meko.call<{ content_base64: string }>("artifact_get", { ...agent, conversation_id: conversationId, content_hash });
    if (createHash("sha256").update(Buffer.from(a.content_base64, "base64")).digest("hex") === content_hash) reports++;
  }
  check("Reportes de incidente", reports, official.decisions.filter((d) => d.action === "BLOCK").length);
  check("Tokens de las explicaciones, consistencia local (no se lee de Meko)", Object.values(traces).reduce((s, t) => s + t.inputTokens + t.outputTokens, 0), panel.explainTotals.inputTokens + panel.explainTotals.outputTokens);

  const pack = { ...agent, datapack_id: week2.patternsDatapackId, conversation_id: week2.traces.conversationId };
  const collective = await meko.call<{ promoted_memories: { data: string }[] }>("memory_get_all", { ...pack, promoted: true, page_size: 100 });
  check("Patrones en la memoria colectiva", week2.patterns.filter((p: { entity: string }) => collective.promoted_memories.some((m) => m.data.includes(`|${p.entity}|`))).length, week2.patterns.length);
  const w = await meko.call<{ messages: { message_id: string }[] }>("conversation_get", { ...pack, include_messages: true, limit: 100 });
  const ids = new Set(w.messages.map((m) => m.message_id));
  check("Trazas de la semana 2", Object.values(week2.traces.traces as Record<string, string>).filter((x) => ids.has(x)).length, week2.decisions.length);

  await meko.close();
  if (failed) throw new Error(`${failed} cifras no coinciden con Meko.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
