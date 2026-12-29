// Guarda la evidencia de Meko que caduca: el catálogo de herramientas y lo que muestra la pestaña Self-learning.
// Sin --verify no escribe memorias ni documentos y no gasta búsquedas. Lo único que crea es una conversación propia por
// datapack («Evidencia de Self-learning»), porque Meko pide conversation_id para leer esa pestaña; al repetir se reusa la misma.
// Uso: pnpm meko:evidence            (guarda results/meko-evidence-AAAA-MM-DD.json, sin pisar uno anterior, y, si llegó completo, actualiza docs/meko-tools.json)
//      pnpm meko:evidence --verify   (solo si la lectura no encontró las cifras: repite hasta 2 pruebas guardadas del datapack de patrones)
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { MEKO_AGENT_ID, Meko } from "../src/lib/meko";
import { TODO_IDS, diffTools, evidenceFile, findScores, readPages, redactor, replayedPrompts, safeToReplaceTools, type Paged } from "../src/lib/meko-evidence";

const WINDOW = "30d"; // el registro guarda unos 30 días; la pestaña muestra 14
const MAX_PAGES = 30; // 10 filas por página
const TARGETS = [0.86, 0.94]; // las dos cifras publicadas
const MAX_REPLAYS = 2; // el plan espera 2 búsquedas; cada repetición es una búsqueda real
const verify = process.argv.includes("--verify");

type Row = Record<string, unknown>;
type Result<T> = { ok: true; data: T } | { ok: false; error: string };

class Reader extends Meko {
  /** El catálogo (tools/list), que el cliente del proyecto no expone. */
  async tools() {
    const client = await this.connect();
    const tools: Array<Row & { name: string }> = [];
    let cursor: string | undefined;
    do {
      const page = await client.listTools(cursor ? { cursor } : undefined);
      tools.push(...(page.tools as Array<Row & { name: string }>));
      cursor = page.nextCursor;
    } while (cursor);
    return tools;
  }

  /** Una repetición no se reintenta: si se cortó por tiempo, Meko ya pudo cobrar la búsqueda. */
  protected override async request(name: string, args: Record<string, unknown>) {
    if (name !== "selflearning_verify") return super.request(name, args);
    const client = await this.connect();
    return client.callTool({ name, arguments: args }, undefined, { timeout: 120_000 });
  }
}

/** Una llamada que falla no debe tirar el resto: la evidencia que sí llegue se guarda igual. */
async function safe<T>(label: string, fn: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e);
    console.log(`  ✗ ${label}: ${error}`);
    return { ok: false, error };
  }
}

/** Con la ventana de 30 días y, si Meko la rechaza, con la de su pestaña (14 días). */
async function withWindow<T>(label: string, fn: (last?: string) => Promise<T>): Promise<Result<T> & { window?: string }> {
  const wide = await safe(`${label} (${WINDOW})`, () => fn(WINDOW));
  if (wide.ok) return { ...wide, window: WINDOW };
  const tab = await safe(`${label} (ventana de la pestaña)`, () => fn());
  return tab.ok ? { ...tab, window: "por omisión" } : wide;
}

const paged = (meko: Meko, tool: string, args: Row, last?: string) =>
  readPages((page) => meko.call<Row>(tool, { ...args, ...(last ? { last } : {}), page }), MAX_PAGES);

const rowsIn = (r: Row) => Object.values(r).filter(Array.isArray).reduce((n, a) => Math.max(n, (a as unknown[]).length), 0);
const describe = (p: Paged) =>
  `${p.responses.reduce((n, r) => n + rowsIn(r), 0)} filas` + (p.truncated ? `, cortado (${p.error ?? `${MAX_PAGES} páginas`})` : "") + (p.noHasMore ? ", sin has_more: puede faltar el resto" : "");

/**
 * Meko anota cada lectura en una conversación. Se usa una aparte para no mezclarla con las de las corridas publicadas;
 * con el mismo session_id, Meko devuelve la que ya existe en vez de crear otra.
 */
async function evidenceConversation(meko: Meko, datapack_id: string) {
  const { id } = await meko.call<{ id?: string }>("conversation_create", {
    datapack_id,
    agent_id: MEKO_AGENT_ID,
    session_id: `mou-memory-evidence-${datapack_id}`,
    title: "Evidencia de Self-learning",
  });
  if (!id) throw new Error("Meko conversation_create: la respuesta no trae `id`.");
  return id;
}

async function selfLearning(meko: Meko, datapack_id: string, canVerify: boolean, budget: { left: number }) {
  console.log(`\nDatapack ${datapack_id}${canVerify ? " (patrones)" : " (señales)"}`);
  const conversation = await safe("conversation_create", () => evidenceConversation(meko, datapack_id));
  const base: Row = { datapack_id, ...(conversation.ok ? { conversation_id: conversation.data } : {}) };
  const status = await withWindow("selflearning_status", (last) => meko.call<Row>("selflearning_status", { ...base, ...(last ? { last } : {}) }));
  const log = await withWindow("selflearning_query_log", (last) => paged(meko, "selflearning_query_log", { ...base, band: "all" }, last));
  const shortfalls: Record<string, unknown> = {};
  for (const todo_id of TODO_IDS) shortfalls[todo_id] = await withWindow(`selflearning_shortfalls ${todo_id}`, (last) => paged(meko, "selflearning_shortfalls", { ...base, todo_id }, last));
  const found = { status, log, shortfalls };

  const hits = findScores(found, TARGETS);
  const strict = new Set(hits.map((h) => h.path));
  const nearMisses = findScores(found, TARGETS, { anyKey: true }).filter((h) => !strict.has(h.path));
  const prompts = replayedPrompts(found);

  // Lectura completa (resultados ordenados) de cada búsqueda con 0.86 o 0.94 y de cada prueba guardada.
  const logIds = new Set<string>();
  for (const h of hits) if (typeof h.context.log_id === "string") logIds.add(h.context.log_id);
  for (const p of prompts) if (p.log_id) logIds.add(p.log_id);
  const details: Record<string, unknown> = {};
  for (const log_id of logIds) details[log_id] = await safe(`selflearning_query_log ${log_id}`, () => meko.call("selflearning_query_log", { ...base, log_id }));

  // --verify: solo en patrones, solo si la lectura no encontró las cifras y con un tope de 2 repeticiones.
  const replays: Record<string, unknown> = {};
  if (verify && canVerify && !hits.length) {
    const targets = prompts.slice(0, budget.left);
    if (prompts.length > targets.length) console.log(`  ✋ ${prompts.length} pruebas guardadas y el tope es ${budget.left}: se repiten solo ${targets.length}.`);
    for (const [i, p] of targets.entries()) {
      if (i) await new Promise((r) => setTimeout(r, 6_500)); // Meko admite 10 repeticiones por minuto
      budget.left--;
      console.log(`  → selflearning_verify ${p.test_prompt_id} (1 búsqueda; quedan ${budget.left} en el tope)`);
      replays[p.test_prompt_id] = await safe(`selflearning_verify ${p.test_prompt_id}`, () => meko.call("selflearning_verify", { ...base, test_prompt_id: p.test_prompt_id }));
    }
  } else if (verify && canVerify) console.log("  --verify no hizo falta: la lectura ya encontró las cifras (no se gastó ninguna búsqueda).");
  const replayHits = findScores(replays, TARGETS, { path: "replays" });

  const quality = status.ok ? (status.data.quality ?? null) : null;
  console.log(`  calidad: ${JSON.stringify(quality)}`);
  console.log(`  registro de búsquedas: ${log.ok ? describe(log.data) : "sin datos"}`);
  console.log(`  pruebas guardadas que ya se repitieron: ${prompts.length}`);
  console.log(`  ${TARGETS.join(" y ")}: ${hits.length ? hits.map((h) => `${h.value} (${h.context.log_id ?? h.context.test_prompt_id ?? "sin id"})`).join(", ") : "no aparecen en claves de puntaje"}`);
  if (nearMisses.length) console.log(`  ojo, también en otras claves: ${nearMisses.map((h) => h.path).join(", ")}`);
  if (replayHits.length) console.log(`  en las repeticiones de hoy: ${replayHits.map((h) => h.value).join(", ")}`);
  const shortfallsOk = Object.values(shortfalls).some((s) => (s as Result<unknown>).ok);
  return { datapack_id, ...found, hits, nearMisses, prompts, details, replays, replayHits, shortfallsOk };
}

function patternsDatapack() {
  if (process.env.MEKO_PATTERNS_DATAPACK_ID) return process.env.MEKO_PATTERNS_DATAPACK_ID;
  const file = "results/week2-seed7-meko.json";
  return existsSync(file) ? String((JSON.parse(readFileSync(file, "utf8")) as { patternsDatapackId?: string }).patternsDatapackId ?? "") : "";
}

async function main() {
  const signals = process.env.MEKO_DATAPACK_ID ?? "";
  const patterns = patternsDatapack();
  const meko = new Reader();
  if (verify) console.log(`Con --verify: si no aparecen las cifras, se repiten hasta ${MAX_REPLAYS} pruebas guardadas (1 búsqueda cada una) y Meko reemplaza su latest_run.`);

  console.log("Catálogo de herramientas (tools/list)");
  const savedFile = JSON.parse(readFileSync("docs/meko-tools.json", "utf8")) as { id: number; result: { tools: { name: string }[] } };
  const tools = await safe("tools/list", () => meko.tools());
  const diff = tools.ok ? diffTools(savedFile.result.tools.map((t) => t.name), tools.data.map((t) => t.name)) : null;
  const writeTools = !!diff && safeToReplaceTools(diff);
  if (tools.ok && diff) {
    console.log(`  ${diff.count} herramientas; nuevas: ${diff.added.join(", ") || "ninguna"}; ya no están: ${diff.removed.join(", ") || "ninguna"}`);
    console.log(`  AMP (Postgres): ${diff.amp ? "sí" : "todavía no"}; del plan, nuevas: ${diff.watchedNew.join(", ") || "ninguna"}; disponibles: ${diff.watched.length}`);
    // Mismo formato que la copia guardada (una sola línea, mismo id) para que el diff muestre solo lo que cambió.
    if (writeTools) writeFileSync("docs/meko-tools.json", `${JSON.stringify({ jsonrpc: "2.0", id: savedFile.id, result: { tools: tools.data } })}\r\n`);
    else console.log("  ✋ No se tocó docs/meko-tools.json porque llegó vacío o le faltan herramientas; la lista completa queda en el JSON de results/.");
  }

  const budget = { left: MAX_REPLAYS };
  const datapacks = {
    signals: await selfLearning(meko, signals, false, budget),
    patterns: patterns ? await selfLearning(meko, patterns, true, budget) : { skipped: "Sin MEKO_PATTERNS_DATAPACK_ID ni results/week2-seed7-meko.json" },
  };
  await meko.close();

  const capturedAt = new Date().toISOString();
  const patternsOk = "shortfallsOk" in datapacks.patterns && datapacks.patterns.shortfallsOk;
  const file = evidenceFile(capturedAt, patternsOk, existsSync);
  const out = {
    capturedAt,
    note: "Lectura de Meko con pnpm meko:evidence. Self-learning solo cuenta las búsquedas hechas con context_search; las repeticiones de selflearning_verify no quedan en el registro, así que su banda se lee en selflearning_shortfalls (latest_run).",
    mcpHost: new URL(process.env.MEKO_MCP_URL ?? "https://mcp.mekodata.ai/mcp").host,
    window: WINDOW,
    verifyRan: verify,
    replaysUsed: MAX_REPLAYS - budget.left,
    tools: diff,
    datapacks,
  };
  // Si no se reemplazó docs/meko-tools.json, aquí queda el catálogo completo tal como llegó.
  const toolsList = tools.ok ? (writeTools ? tools.data.map((t) => t.name) : tools.data) : { error: tools.error };
  const secrets = [process.env.MEKO_API_KEY, process.env.GROQ_API_KEY];
  const clean = (data: unknown, keys: boolean) => JSON.parse(JSON.stringify(data, redactor(secrets, { keys }))) as Row;
  writeFileSync(file, `${JSON.stringify({ ...clean(out, true), toolsList: clean(toolsList, false) }, null, 2)}\n`);
  console.log(`\nGuardado en ${file}${writeTools ? " y docs/meko-tools.json" : ""}. Antes de hacer commit, revisa el diff (por ejemplo: grep -n '@' ${file}).`);

  if (!patternsOk) {
    console.error("✗ No se pudo leer el self-learning del datapack de patrones, que es donde viven 0.86 y 0.94. Revisa la llave (rol de dueño) y el id.");
    process.exitCode = 1;
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
