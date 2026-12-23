import { WINDOW_MS } from "./agents/constants";
import { LocalSharedMemory } from "./agents/memory";
import { measure } from "./agents/metrics";
import { runStream, type RunResult } from "./agents/pipeline";
import type { TraceMeta } from "./agents/trace";
import type { Decision, Entity, Signal } from "./agents/types";
import { generateDataset } from "./data/generator";
import type { AuthEvent, Dataset } from "./data/types";
import { money } from "./format";

// ¿Cuánto contexto hace falta? Mide en local, sin Meko ni Groq, el tamaño de lo que leen los agentes en la semilla 42:
// el flujo completo, la ventana propia de cada vigilante, las señales compartidas, lo que el Investigador recupera por
// decisión y la explicación. También mide cuántas búsquedas ahorra el índice local de entidades (semillas 42, 7 y 1337).
// Lo usa scripts/context-budget.ts (pnpm run:context), y context-budget.test.ts comprueba results/context-budget.json.

const SEED = 42;
const INDEX_SEEDS = [42, 7, 1337];
// Sin tokenizador (no se agregan dependencias): la aproximación habitual de 4 caracteres por token, marcada con «≈».
const tokens = (chars: number) => Math.round(chars / 4);
// Lo que leería un agente de cada evento: todo menos la etiqueta attackId, que los agentes no ven.
const FIELDS = ["seq", "ts", "userId", "type", "ip", "country", "city", "lat", "lon", "deviceId", "amount"] as const;

/** Memoria local que además anota qué devolvió cada consulta (como scripts/recall.ts). */
class RecordingMemory extends LocalSharedMemory {
  readonly recalls = new Map<number, Signal[]>();
  override async recall(entities: Entity[], atSeq: number) {
    const out = await super.recall(entities, atSeq);
    this.recalls.set(atSeq, out);
    return out;
  }
}

/** La misma memoria sin el índice de entidades: consulta cada vez que el Investigador investiga. */
class NoIndexMemory extends RecordingMemory {
  override mightKnow() {
    return true;
  }
}

const round2 = (n: number) => Math.round(n * 100) / 100;
const mean = (xs: number[]) => (xs.length ? round2(xs.reduce((a, b) => a + b, 0) / xs.length) : 0);
const size = (chars: number) => ({ chars, tokens: tokens(chars) });
const csvRow = (e: AuthEvent) => FIELDS.map((f) => (f === "amount" ? (e.amount ?? "") : e[f])).join(",");
const textChars = (signals: Signal[]) => signals.reduce((a, s) => a + s.text.length, 0);

/** Lo que cuenta para comparar con y sin índice: búsquedas, decisiones, alertas, bloqueos, eventos impedidos y dinero. */
function summary(ds: Dataset, run: RunResult) {
  const count = (a: Decision["action"]) => run.decisions.filter((d) => d.action === a).length;
  return { searches: run.memory.reads, decisions: run.decisions.length, alerts: count("ALERT"), blocks: count("BLOCK"), prevented: run.prevented.size, stolen: measure(ds, run).stolen };
}

export interface ContextBudgetInput {
  official: { decisions: Decision[] }; // results/seed42-meko.json: las decisiones explicadas de la corrida oficial
  traces: Record<string, TraceMeta>; // results/seed42-traces.json: tokens que devolvió Groq por explicación
}

export async function contextBudget({ official, traces }: ContextBudgetInput) {
  const ds = generateDataset({ seed: SEED });
  const memory = new RecordingMemory();
  const run = await runStream(ds, memory);

  // 1. El flujo completo y la ventana propia de cada vigilante (2 h), en CSV (una línea por evento) y en JSON.
  const rows = ds.events.map(csvRow);
  const csvChars = [FIELDS.join(","), ...rows].join("\n").length;
  const jsonChars = JSON.stringify(ds.events.map((e) => Object.fromEntries(Object.entries(e).filter(([k]) => k !== "attackId")))).length;
  const ms = ds.events.map((e) => Date.parse(e.ts));
  let window = { events: 0, chars: 0 };
  for (let i = 0, j = 0, chars = 0; i < rows.length; i++) {
    chars += rows[i].length + 1;
    while (ms[i] - ms[j] > WINDOW_MS) chars -= rows[j++].length + 1;
    if (i - j + 1 > window.events) window = { events: i - j + 1, chars };
  }

  // 2. Lo que recupera el Investigador: las señales anteriores al evento (las que cuenta memoryHits).
  const prior = (seq: number) => (memory.recalls.get(seq) ?? []).filter((s) => s.seq < seq);
  const explained = official.decisions.map((d) => ({ seq: d.seq, meko: d.memoryHits, local: prior(d.seq) }));
  const queries = [...memory.recalls.keys()].map((seq) => ({ seq, signals: prior(seq) }));
  const biggest = queries.reduce((a, b) => (b.signals.length > a.signals.length ? b : a));

  // 3. La explicación: tokens reales que devolvió Groq en la corrida oficial.
  const t = Object.values(traces);
  const input = t.reduce((a, x) => a + x.inputTokens, 0);
  const output = t.reduce((a, x) => a + x.outputTokens, 0);

  // 4. El índice local de entidades: con él y sin él (mightKnow siempre en true), en tres semillas.
  const index = [];
  for (const seed of INDEX_SEEDS) {
    const d = generateDataset({ seed });
    const noIndex = new NoIndexMemory();
    const [withIndex, withoutIndex] = [await runStream(d, new LocalSharedMemory()), await runStream(d, noIndex)];
    const known = new Set(withIndex.decisions.map((x) => x.seq));
    const decided = new Set(withoutIndex.decisions.map((x) => x.seq));
    const extra = withoutIndex.decisions.filter((x) => !known.has(x.seq));
    const extraRecalled = extra.flatMap((x) => (noIndex.recalls.get(x.seq) ?? []).filter((s) => s.seq < x.seq));
    // Búsquedas sin decisión: el Investigador miró la memoria y no había nada de esas entidades.
    const empty = [...noIndex.recalls].filter(([seq]) => !decided.has(seq));
    const extraSearches = { count: withoutIndex.memory.reads - withIndex.memory.reads, foundNothing: empty.length, gaveDecision: extra.length };
    const adds = noIndex.recalls.size === withoutIndex.memory.reads && extraSearches.count === extraSearches.foundNothing + extraSearches.gaveDecision;
    if (!adds || empty.some(([, found]) => found.length > 0)) throw new Error(`Semilla ${seed}: las búsquedas sin índice no cuadran.`);
    const same = JSON.stringify(withoutIndex.decisions.filter((x) => known.has(x.seq))) === JSON.stringify(withIndex.decisions);
    index.push({
      seed,
      withIndex: summary(d, withIndex),
      withoutIndex: summary(d, withoutIndex),
      // Cada decisión que hay con el índice sale idéntica sin él (acción, puntos, razones y memoryHits), y se impiden los mismos eventos.
      sameDecisions: same && JSON.stringify([...withIndex.prevented]) === JSON.stringify([...withoutIndex.prevented]),
      // Las búsquedas de más: unas no encuentran nada y las otras dan una decisión nueva (extraDecisions).
      extraSearches,
      extraDecisions: {
        count: extra.length,
        allAllowWithZeroPoints: extra.every((x) => x.action === "ALLOW" && x.score === 0),
        recalledKinds: [...new Set(extraRecalled.map((s) => s.kind))].sort(),
      },
    });
  }

  return {
    seed: SEED,
    meko: false,
    tokens: "≈ caracteres / 4: aproximación para comparar tamaños, sin tokenizador. La explicación usa los tokens reales que devolvió Groq.",
    flow: { events: ds.events.length, hours: Math.round((ms[ms.length - 1] - ms[0]) / 3600_000), fields: [...FIELDS], csv: size(csvChars), json: size(jsonChars) },
    watcherWindow: { hours: WINDOW_MS / 3600_000, maxEvents: window.events, csv: size(window.chars) },
    signals: { count: run.signals.length, text: size(textChars(run.signals)) },
    recall: {
      explained: {
        decisions: explained.length,
        meko: { meanSignals: mean(explained.map((x) => x.meko)), maxSignals: Math.max(...explained.map((x) => x.meko)) },
        local: {
          meanSignals: mean(explained.map((x) => x.local.length)),
          maxSignals: Math.max(...explained.map((x) => x.local.length)),
          meanTokens: Math.round(mean(explained.map((x) => tokens(textChars(x.local))))),
          maxTokens: Math.max(...explained.map((x) => tokens(textChars(x.local)))),
        },
      },
      allQueries: {
        queries: queries.length,
        meanSignals: mean(queries.map((q) => q.signals.length)),
        maxSignals: biggest.signals.length,
        maxSeq: biggest.seq,
        meanTokens: Math.round(mean(queries.map((q) => tokens(textChars(q.signals))))),
        maxTokens: Math.max(...queries.map((q) => tokens(textChars(q.signals)))),
      },
    },
    explanation: { calls: t.length, inputTokens: input, outputTokens: output, totalTokens: input + output, meanTokens: Math.round((input + output) / t.length), source: `results/seed${SEED}-traces.json` },
    index: {
      note: "El índice guarda solo qué entidades (cuenta, IP, subred, aparato) ya tienen señales; el contenido se lee de la memoria (Meko en la corrida oficial). No anota la cuenta de un intento fallido ajeno, que no cuenta contra su dueño. Sin el índice, el Investigador consulta cada vez que investiga (todo retiro o cambio de cuenta, aunque no haya nada de esas entidades): las búsquedas de más no cambian ninguna decisión; la mayoría no encuentra nada (foundNothing) y el resto solo trae esos intentos ajenos (recalledKinds), que dan decisiones ALLOW de 0 puntos.",
      seeds: index,
    },
  };
}

export type ContextBudget = Awaited<ReturnType<typeof contextBudget>>;

/** El resumen que imprime `pnpm run:context`. */
export function contextSummary(b: ContextBudget): string[] {
  const n = (x: number) => x.toLocaleString("en-US");
  const r = b.recall;
  return [
    `Presupuesto de contexto · semilla ${b.seed} · en local, sin Meko ni Groq (tokens ≈ caracteres / 4)`,
    "",
    `Flujo completo (${n(b.flow.events)} eventos en ${b.flow.hours} horas, sin la etiqueta attackId): ≈ ${n(b.flow.csv.tokens)} tokens en CSV y ≈ ${n(b.flow.json.tokens)} en JSON.`,
    `Ventana propia de cada vigilante (${b.watcherWindow.hours} h): como mucho ${b.watcherWindow.maxEvents} eventos, ≈ ${n(b.watcherWindow.csv.tokens)} tokens en CSV.`,
    `Señales compartidas en la memoria: ${b.signals.count}, ≈ ${n(b.signals.text.tokens)} tokens de texto.`,
    `Recuperado por cada alerta o bloqueo explicado (${r.explained.decisions}): ${r.explained.meko.meanSignals} señales de promedio y ${r.explained.meko.maxSignals} como máximo en Meko; en local, ${r.explained.local.meanSignals} y ${r.explained.local.maxSignals}, ≈ ${r.explained.local.meanTokens} tokens de promedio y ≈ ${r.explained.local.maxTokens} como máximo.`,
    `Recuperado por consulta en local (${r.allQueries.queries}): ${r.allQueries.meanSignals} señales de promedio y ${r.allQueries.maxSignals} como máximo (#${r.allQueries.maxSeq}), ≈ ${r.allQueries.meanTokens} tokens de promedio y ≈ ${r.allQueries.maxTokens} como máximo.`,
    `Explicación de cada decisión (tokens reales de Groq): ${n(b.explanation.meanTokens)} de promedio, ${n(b.explanation.totalTokens)} en total (${n(b.explanation.inputTokens)} de entrada y ${n(b.explanation.outputTokens)} de salida).`,
    "",
    "Índice local de entidades con señales (solo las llaves; el contenido se lee de la memoria):",
    ...b.index.seeds.map(
      (x) =>
        `  semilla ${x.seed}: ${x.withIndex.searches} búsquedas con el índice y ${x.withoutIndex.searches} sin él. ` +
        (x.sameDecisions
          ? `Mismas alertas (${x.withIndex.alerts}), bloqueos (${x.withIndex.blocks}), eventos impedidos (${x.withIndex.prevented}) y dinero robado (${money(x.withIndex.stolen)})`
          : "Cambian decisiones") +
        `; de las ${x.extraSearches.count} búsquedas de más, ${x.extraSearches.foundNothing} no encuentran nada y ${x.extraSearches.gaveDecision} dan una decisión${x.extraDecisions.allAllowWithZeroPoints ? " ALLOW de 0 puntos" : " nueva"}.`,
    ),
  ];
}
