// Corre el flujo sin memoria compartida y con ella, y compara.
// Uso: pnpm run:compare [semilla] [--meko] [--explain] [--panel --out archivo.json] [--limit N]
//      pnpm run:compare --events archivo.json [--home MX] [--limit N]   (eventos propios, solo en local)
// La terminal sale en inglés; con --es, en español. Lo que se escribe en results/ va siempre en español.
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
import { argsError, CLI, cliLang } from "../src/lib/cli-i18n";
import type { Lang } from "../src/lib/i18n";
import { Meko } from "../src/lib/meko";
import { Explainer, EXPLAIN_MODEL } from "../src/lib/agents/explainer";
import { toPanelData } from "../src/lib/panel-format";

const LANG = cliLang(process.argv.slice(2));
const T = CLI[LANG];
const C = T.compare;
const USAGE = C.usage.map((args, i) => `${i ? " ".repeat(T.usage.length) : T.usage} pnpm run:compare ${args}`).join("\n");
const OFFICIAL_PANEL = "public/panel-data.json";

/** Lee y valida los argumentos antes de correr nada: un error aquí no gasta búsquedas en Meko ni pisa archivos. */
function options() {
  const fail = (msg: string): never => {
    console.error(`${msg}\n${USAGE}`);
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
        es: { type: "boolean" },
      },
      allowPositionals: true,
    });
  } catch (e) {
    return fail(argsError(e, LANG));
  }
  const { values, positionals } = parsed;
  if (positionals.length > 1) fail(T.oneSeed(positionals.length, positionals.join(" ")));
  if (positionals[0] !== undefined && !/^\d+$/.test(positionals[0])) fail(T.badSeed(positionals[0]));
  if (values.limit !== undefined && !/^[1-9]\d*$/.test(values.limit)) fail(C.badLimit(values.limit));
  // Eventos propios: solo en local (no gasta Meko ni Groq) y sin escribir en public/.
  if (values.events !== undefined) {
    if (values.events === "") fail(C.eventsPath);
    if (positionals.length) fail(C.seedOrEvents);
    if (values.meko || values.explain) fail(C.eventsLocal);
    if (values.panel || values.out !== undefined) fail(C.eventsNoPanel);
  }
  if (values.home !== undefined) {
    if (values.events === undefined) fail(C.homeNeedsEvents);
    if (!/^[A-Za-z]{2,3}$/.test(values.home)) fail(C.badHome(values.home));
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
    else fail(C.panelNeedsOut(seed, OFFICIAL_PANEL));
  } else if (values.out !== undefined) fail(C.outNeedsPanel);
  return { seed, useMeko, explain: values.explain ?? false, out, limit: values.limit === undefined ? undefined : Number(values.limit), events, home };
}

/** Lee el archivo de eventos; si no se puede, explica por qué y sale sin correr nada. */
function readEvents(file: string, home: string): EventsFile {
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(file, "utf8"));
  } catch (e) {
    console.error(C.notJson(file, printable((e as Error).message)));
    process.exit(2);
  }
  try {
    return parseEvents(raw, { homeCountry: home });
  } catch (e) {
    if (!(e instanceof EventsFileError)) throw e;
    console.error(`${file}: ${printable(e.in(LANG))}`);
    process.exit(2);
  }
}

/** Una línea por alerta o bloqueo: evento, puntos y señales que se juntaron (con el evento de origen si es anterior). */
function flagged(events: AuthEvent[], run: RunResult, lang: Lang): string[] {
  return run.decisions
    .filter((d) => d.action !== "ALLOW")
    .map((d) => {
      const e = events[d.seq];
      const why = d.reasons.map((r) => `${r.kind} +${r.points}${r.fromSeq === d.seq ? "" : ` (#${r.fromSeq})`}`).join(", ");
      return CLI[lang].compare.flagged({ seq: d.seq, action: d.action, type: e.type, user: e.userId, city: e.city, score: d.score, why });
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
  const { events, labeled, attacks, warnings, warningsIn } = readEvents(file, home);
  const ds = toDataset(events);
  const isolated = await runStream(ds, new IsolatedMemory(), { limit, homeCountry: home });
  const withMemory = await runStream(ds, new LocalSharedMemory(), { limit, homeCountry: home });

  // Con etiquetas (attackId) se mide por ataque, igual que con una semilla; sin ellas solo se sabe qué se decidió.
  const truth = seen({ events, attacks }, limit);
  const metrics = labeled ? ([measure(truth, isolated), measure(truth, withMemory)] as const) : null;
  const processed = limit ? Math.min(limit, events.length) : events.length;
  // El mismo informe en el idioma que se pida: uno para la terminal y otro, siempre en español, para el archivo.
  const report = (lang: Lang) => {
    const { compare: t, runLabel } = CLI[lang];
    return {
      title: t.eventsTitle(file),
      info: t.eventsInfo(processed, home),
      notes: [...warningsIn(lang).map(t.warning), ...(labeled ? [] : [t.unlabeled])],
      table: metrics ? compareTable(...metrics, lang) : decisionsTable(events, isolated, withMemory, lang),
      runs: [withMemory, isolated].map((r) => ({ label: t.flaggedTitle(runLabel(r.label)), items: flagged(events, r, lang) })),
      list: (items: string[], bullet: string) => (items.length ? items : [t.none]).map((x) => `${bullet}${x}`),
    };
  };
  const shown = report(LANG);
  console.log(["", `${shown.title} · ${shown.info}`, ...shown.notes.flatMap((n) => ["", n]), "", shown.table, ...shown.runs.flatMap((r) => ["", r.label, ...shown.list(r.items, "  ")])].join("\n"));

  // Como con una semilla, los resultados van a results/ con «-local» en el nombre (fuera de git); nunca a public/.
  mkdirSync("results", { recursive: true });
  const tag = `results/events-${basename(file, extname(file))}-local`;
  const saved = report("es");
  writeFileSync(`${tag}.md`, [`# ${saved.title}`, "", saved.info, ...saved.notes.flatMap((n) => ["", n]), "", saved.table, ...saved.runs.flatMap((r) => ["", `## ${r.label}`, "", ...saved.list(r.items, "- ")]), ""].join("\n"));
  const [a, b] = metrics ?? [counts(isolated), counts(withMemory)];
  writeFileSync(`${tag}.json`, JSON.stringify({ file, events: processed, homeCountry: home, labeled, warnings, isolated: a, shared: b, decisions: withMemory.decisions.filter((d) => d.action !== "ALLOW") }, null, 2));
  console.log(`\n${C.results(`${tag}.md`, `${tag}.json`)}`);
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
      console.log(C.explained(d.seq, x.inputTokens, x.outputTokens, x.ms));
    }
    explained = lines.join("\n");
    explainTotals = ex.totals;
  }
  await shared.close();

  const truth = seen(ds, limit);
  const a = measure(truth, isolated);
  const b = measure(truth, withMemory);
  console.log(`\n${C.seedTitle(seed, limit ?? ds.events.length)}\n`);
  console.log(compareTable(a, b, LANG));
  console.log(`\n${C.time} ${T.runLabel(a.label)} ${a.ms} ms · ${T.runLabel(b.label)} ${b.ms} ms`);

  mkdirSync("results", { recursive: true });
  const tag = `seed${seed}-${useMeko ? "meko" : "local"}${limit ? `-${limit}` : ""}`;
  const runInfo = shared instanceof MekoMemory ? `\nCorrida en Meko: conversación \`${shared.runId}\` del datapack \`${process.env.MEKO_DATAPACK_ID}\`.\n` : "";
  const explainInfo = explainTotals
    ? `\n## Explicaciones del Investigador\n\nModelo \`${EXPLAIN_MODEL}\` en Groq · ${explainTotals.calls} explicaciones · ${explainTotals.inputTokens + explainTotals.outputTokens} tokens · ${explainTotals.kbSearches} búsquedas en la base de conocimiento · ${explainTotals.traces} trazas y ${explainTotals.artifacts} reportes guardados en Meko.\n\n${explained}`
    : "";
  writeFileSync(`results/${tag}.md`, `# Semilla ${seed}\n${runInfo}\n${compareTable(a, b)}\n${explainInfo}`);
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
    console.log(C.panelData(out));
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
