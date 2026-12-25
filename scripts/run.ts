// Corre el flujo sin memoria compartida y con ella, y compara.
// Uso: pnpm run:compare [semilla] [--meko] [--explain] [--panel --out archivo.json] [--limit N]
//      pnpm run:compare --events archivo.json [--home MX] [--limit N]   (eventos propios, solo en local)
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { basename, dirname, extname } from "node:path";
import { parseArgs } from "node:util";
import { generateDataset } from "../src/lib/data/generator";
import { attacksOf, EventsFileError, parseEvents, printable, toDataset, type EventsFile, type LabeledAttack } from "../src/lib/data/events-file";
import type { AuthEvent } from "../src/lib/data/types";
import { HOME_COUNTRY } from "../src/lib/agents/constants";
import { IsolatedMemory, LocalSharedMemory, MekoMemory, type SignalMemory } from "../src/lib/agents/memory";
import { runStream, type RunResult } from "../src/lib/agents/pipeline";
import { compareTable, decisionsTable, measure } from "../src/lib/agents/metrics";
import { Meko } from "../src/lib/meko";
import { Explainer, EXPLAIN_MODEL } from "../src/lib/agents/explainer";
import { toPanelData } from "../src/lib/panel-format";

const USO = [
  "Uso: pnpm run:compare [semilla] [--meko] [--explain] [--panel --out archivo.json] [--limit N]",
  "     pnpm run:compare --events archivo.json [--home MX] [--limit N]",
].join("\n");
const OFFICIAL_PANEL = "public/panel-data.json";

/** Lee y valida los argumentos antes de correr nada: un error aquí no gasta búsquedas en Meko ni pisa archivos. */
function options() {
  const fail = (msg: string): never => {
    console.error(`${msg}\n${USO}`);
    process.exit(2);
  };
  let parsed;
  try {
    parsed = parseArgs({
      args: process.argv.slice(2),
      options: {
        limit: { type: "string" },
        out: { type: "string" },
        meko: { type: "boolean" },
        explain: { type: "boolean" },
        panel: { type: "boolean" },
        events: { type: "string" },
        home: { type: "string" },
      },
      allowPositionals: true,
    });
  } catch (e) {
    return fail((e as Error).message);
  }
  const { values, positionals } = parsed;
  if (positionals.length > 1) fail(`Solo se acepta una semilla y llegaron ${positionals.length}: ${positionals.join(" ")}.`);
  if (positionals[0] !== undefined && !/^\d+$/.test(positionals[0])) fail(`La semilla debe ser un número entero: ${positionals[0]}.`);
  if (values.limit !== undefined && !/^[1-9]\d*$/.test(values.limit)) fail(`--limit debe ser un número entero mayor que 0: ${values.limit}.`);
  // Eventos propios: solo en local (no gasta Meko ni Groq) y sin escribir en public/.
  if (values.events !== undefined) {
    if (values.events === "") fail("--events necesita la ruta de un archivo JSON.");
    if (positionals.length) fail("Usa una semilla o --events, no las dos.");
    if (values.meko || values.explain) fail("--events corre solo en local: sin --meko ni --explain.");
    if (values.panel || values.out !== undefined) fail("--events no escribe datos del panel: el panel solo muestra las corridas publicadas.");
  }
  if (values.home !== undefined) {
    if (values.events === undefined) fail("--home solo sirve con --events: los clientes de las semillas son de México.");
    if (!/^[A-Za-z]{2,3}$/.test(values.home)) fail(`--home debe ser un código de país de 2 o 3 letras, como MX o ES: ${values.home}.`);
  }
  const events = values.events ?? null;
  const home = (values.home ?? HOME_COUNTRY).toUpperCase();
  const seed = Number(positionals[0] ?? 42);
  const useMeko = values.meko ?? false;
  let out: string | null = null;
  if (values.panel) {
    // Sin --out, --panel solo escribe el archivo oficial, y solo desde la corrida oficial (semilla 42 en Meko).
    if (values.out !== undefined) out = values.out;
    else if (seed === 42 && useMeko) out = OFFICIAL_PANEL;
    else fail(`Con --panel indica --out (por ejemplo --out public/runs/seed-${seed}.json). Sin --out solo se escribe ${OFFICIAL_PANEL}, con la semilla 42 y --meko.`);
  } else if (values.out !== undefined) fail("--out solo sirve con --panel.");
  return { seed, useMeko, explain: values.explain ?? false, out, limit: values.limit === undefined ? undefined : Number(values.limit), events, home };
}

/** Lee el archivo de eventos; si no se puede, explica por qué y sale sin correr nada. */
function readEvents(file: string, home: string): EventsFile {
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(file, "utf8"));
  } catch (e) {
    console.error(`No se pudo leer ${file} como JSON: ${printable((e as Error).message)}`);
    process.exit(2);
  }
  try {
    return parseEvents(raw, { homeCountry: home });
  } catch (e) {
    if (!(e instanceof EventsFileError)) throw e;
    console.error(`${file}: ${printable(e.message)}`);
    process.exit(2);
  }
}

/** Una línea por alerta o bloqueo: evento, puntos y señales que se juntaron (con el evento de origen si es anterior). */
function flagged(events: AuthEvent[], run: RunResult): string[] {
  return run.decisions
    .filter((d) => d.action !== "ALLOW")
    .map((d) => {
      const e = events[d.seq];
      const why = d.reasons.map((r) => `${r.kind} +${r.points}${r.fromSeq === d.seq ? "" : ` (#${r.fromSeq})`}`).join(", ");
      return `#${d.seq} ${d.action} · ${e.type} de ${e.userId} desde ${e.city} (${d.score} puntos): ${why}`;
    });
}

/** Lo que hizo una corrida, para el JSON de resultados cuando no hay etiquetas con qué medir. */
const counts = (r: RunResult) => ({
  label: r.label,
  decisions: r.decisions.length,
  alerts: r.decisions.filter((d) => d.action === "ALERT").length,
  blocks: r.decisions.filter((d) => d.action === "BLOCK").length,
  prevented: r.prevented.size,
  frozen: r.frozenAt.size,
  memoryReads: r.memory.reads,
  memoryWrites: r.memory.writes,
});

/** Con --limit solo se mide lo que se procesó: un retiro que nadie leyó no cuenta como robado. */
const seen = (ds: { events: AuthEvent[]; attacks: LabeledAttack[] }, limit?: number) => {
  if (!limit) return ds;
  const events = ds.events.slice(0, limit);
  return { events, attacks: attacksOf(events) };
};

/** Las mismas reglas con eventos propios, sin memoria compartida y con ella (local). Sin etiquetas, solo decisiones y alertas. */
async function runEvents(file: string, home: string, limit?: number) {
  const { events, labeled, attacks, warnings } = readEvents(file, home);
  const ds = toDataset(events);
  const isolated = await runStream(ds, new IsolatedMemory(), { limit, homeCountry: home });
  const withMemory = await runStream(ds, new LocalSharedMemory(), { limit, homeCountry: home });

  // Con etiquetas (attackId) se mide por ataque, igual que con una semilla; sin ellas solo se sabe qué se decidió.
  const truth = seen({ events, attacks }, limit);
  const metrics = labeled ? ([measure(truth, isolated), measure(truth, withMemory)] as const) : null;
  const table = metrics ? compareTable(...metrics) : decisionsTable(events, isolated, withMemory);
  const processed = limit ? Math.min(limit, events.length) : events.length;
  const title = `Eventos de ${file}`;
  const info = `${processed} eventos · país de casa ${home}`;
  const notes = [...warnings.map((w) => `Aviso: ${w}`), ...(labeled ? [] : ["Sin etiquetas attackId: se muestran los bloqueos y las alertas, sin métricas por ataque."])];
  const runs = [withMemory, isolated].map((r) => ({ label: `Alertas y bloqueos · ${r.label}`, items: flagged(events, r) }));

  const list = (items: string[], bullet: string) => (items.length ? items.map((x) => `${bullet}${x}`) : [`${bullet}(ninguna)`]);
  console.log(["", `${title} · ${info}`, ...notes.flatMap((n) => ["", n]), "", table, ...runs.flatMap((r) => ["", r.label, ...list(r.items, "  ")])].join("\n"));

  // Como con una semilla, los resultados van a results/ con «-local» en el nombre (fuera de git); nunca a public/.
  mkdirSync("results", { recursive: true });
  const tag = `results/events-${basename(file, extname(file))}-local`;
  writeFileSync(`${tag}.md`, [`# ${title}`, "", info, ...notes.flatMap((n) => ["", n]), "", table, ...runs.flatMap((r) => ["", `## ${r.label}`, "", ...list(r.items, "- ")]), ""].join("\n"));
  const [a, b] = metrics ?? [counts(isolated), counts(withMemory)];
  writeFileSync(`${tag}.json`, JSON.stringify({ file, events: processed, homeCountry: home, labeled, warnings, isolated: a, shared: b, decisions: withMemory.decisions.filter((d) => d.action !== "ALLOW") }, null, 2));
  console.log(`\nResultados → ${tag}.md y ${tag}.json`);
}

async function main() {
  const opts = options();
  if (opts.events) return runEvents(opts.events, opts.home, opts.limit);
  const { seed, useMeko, explain, out, limit } = opts;
  const ds = generateDataset({ seed });

  const isolated = await runStream(ds, new IsolatedMemory(), { limit });
  const shared: SignalMemory = useMeko
    ? await MekoMemory.open(new Meko(), `Corrida semilla ${seed}${limit ? ` (${limit} eventos)` : ""}`)
    : new LocalSharedMemory();
  const withMemory = await runStream(ds, shared, { limit });

  // El paso explicador redacta cada alerta y bloqueo (ya decididos por las reglas) y deja la traza en Meko.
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

  const truth = seen(ds, limit);
  const a = measure(truth, isolated);
  const b = measure(truth, withMemory);
  const table = compareTable(a, b);
  console.log(`\nSemilla ${seed} · ${limit ?? ds.events.length} eventos\n`);
  console.log(table);
  console.log(`\nTiempo: ${a.label} ${a.ms} ms · ${b.label} ${b.ms} ms`);

  mkdirSync("results", { recursive: true });
  const tag = `seed${seed}-${useMeko ? "meko" : "local"}${limit ? `-${limit}` : ""}`;
  const runInfo = shared instanceof MekoMemory ? `\nCorrida en Meko: conversación \`${shared.runId}\` del datapack \`${process.env.MEKO_DATAPACK_ID}\`.\n` : "";
  const explainInfo = explainTotals
    ? `\n## Explicaciones del Investigador\n\nModelo \`${EXPLAIN_MODEL}\` en Groq · ${explainTotals.calls} explicaciones · ${explainTotals.inputTokens + explainTotals.outputTokens} tokens · ${explainTotals.kbSearches} búsquedas en la base de conocimiento · ${explainTotals.traces} trazas y ${explainTotals.artifacts} reportes guardados en Meko.\n\n${explained}`
    : "";
  writeFileSync(`results/${tag}.md`, `# Semilla ${seed}\n${runInfo}\n${table}\n${explainInfo}`);
  if (out) {
    const data = toPanelData({
      ds,
      limit,
      isolated: [isolated, a],
      shared: [withMemory, b],
      source: shared instanceof MekoMemory ? { meko: true, conversationId: shared.runId, datapackId: process.env.MEKO_DATAPACK_ID } : { meko: false },
      explainModel: explain ? EXPLAIN_MODEL : null,
      explainTotals,
      explanations,
    });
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
