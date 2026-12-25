// ¿Cuánto recuperó Meko de la memoria compartida en la corrida oficial (semilla 42)? Sin gastar búsquedas:
// compara lo grabado (results/seed42-meko.json y public/panel-data.json) con la repetición local, que recuerda todo.
// Uso: pnpm run:recall   → imprime el resumen y escribe results/recall-seed42.json
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { ALERT_AT } from "../src/lib/agents/constants";
import { score } from "../src/lib/agents/investigator";
import { LocalSharedMemory } from "../src/lib/agents/memory";
import type { Metrics } from "../src/lib/agents/metrics";
import { runStream } from "../src/lib/agents/pipeline";
import type { Decision, Entity, Reason, Signal } from "../src/lib/agents/types";
import { generateDataset } from "../src/lib/data/generator";
import type { AuthEvent } from "../src/lib/data/types";
import type { PanelData } from "../src/lib/panel-format";

const SEED = 42;
const OUT = "results/recall-seed42.json";
const SEARCH_LIMIT = 40; // `limit` de memory_search en MekoMemory.recall (src/lib/agents/memory.ts)
const MIN_SCORE = 0.2; // memory_search_min_score por defecto (docs/meko-tools.json): Meko descarta las coincidencias más débiles

/** Memoria local que además anota qué devolvió cada consulta. */
class RecordingMemory extends LocalSharedMemory {
  readonly recalls = new Map<number, Signal[]>();
  override async recall(entities: Entity[], atSeq: number) {
    const out = await super.recall(entities, atSeq);
    this.recalls.set(atSeq, out);
    return out;
  }
}

const json = <T>(path: string) => JSON.parse(readFileSync(path, "utf8")) as T;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const reasonKey = (r: Pick<Reason, "kind" | "points" | "agent" | "fromSeq" | "detail">) => [r.kind, r.points, r.agent, r.fromSeq, r.detail];
const blocks = (ds: Decision[]) => ds.filter((d) => d.action === "BLOCK").map((d) => [d.seq, d.score, d.reasons.map((r) => r.kind).sort()]);

function combinations<T>(items: T[], k: number): T[][] {
  if (k === 0) return [[]];
  return items.flatMap((x, i) => combinations(items.slice(i + 1), k - 1).map((rest) => [x, ...rest]));
}

async function main() {
  const official = json<{ shared: Metrics; decisions: Decision[] }>(`results/seed${SEED}-meko.json`);
  const panel = json<PanelData>("public/panel-data.json");
  const ds = generateDataset({ seed: SEED });
  const memory = new RecordingMemory();
  const local = await runStream(ds, memory);

  // 1. Solo vale comparar si la repetición local siguió el mismo flujo que la corrida en Meko.
  const flow = {
    blocks: same(blocks(local.decisions), blocks(official.decisions)),
    prevented: same([...local.prevented].sort((a, b) => a - b), [...panel.shared.prevented].sort((a, b) => a - b)),
    signals: same(local.signals.map((s) => [s.seq, s.kind, s.agent, s.severity, s.entities]), panel.shared.signals),
  };
  if (!flow.blocks || !flow.prevented || !flow.signals) {
    console.error("La repetición local no sigue el flujo de la corrida oficial; la comparación no vale.", flow);
    process.exit(1);
  }

  const current = (seq: number) => local.signals.filter((s) => s.seq === seq);
  const prior = (seq: number) => (memory.recalls.get(seq) ?? []).filter((s) => s.seq < seq);
  const event = (seq: number): AuthEvent => ds.events[seq];
  const describe = (s: Signal, e: AuthEvent) => ({ seq: s.seq, kind: s.kind, userId: s.userId, hoursBefore: Math.round(((Date.parse(e.ts) - Date.parse(s.ts)) / 3600_000) * 10) / 10 });

  // 2. Consultas y decisiones. Un evento sin señal propia solo tiene decisión si la memoria devuelve algo:
  //    esas consultas son las únicas que cambian el número de decisiones.
  const memoryOnly = [...memory.recalls.keys()].filter((seq) => current(seq).length === 0 && prior(seq).length > 0);
  const missingDecisions = local.decisions.length - official.shared.decisions;

  // 3. memoryHits de las decisiones que se guardaron (alertas y bloqueos).
  const localBySeq = new Map(local.decisions.map((d) => [d.seq, d]));
  const rows = official.decisions.map((d) => {
    const mine = localBySeq.get(d.seq)!;
    return { seq: d.seq, action: d.action, official: d.memoryHits, local: mine.memoryHits, equal: d.memoryHits === mine.memoryHits };
  });

  // 4. Qué señal faltó: los conjuntos que, quitados de lo que recordó la versión local, dan las mismas razones que grabó Meko.
  const missing = rows
    .filter((r) => r.official < r.local)
    .map((r) => {
      const d = official.decisions.find((x) => x.seq === r.seq)!;
      const e = event(r.seq);
      const recalled = prior(r.seq);
      const candidates = combinations(recalled, r.local - r.official).filter((gone) => {
        const kept = recalled.filter((s) => !gone.includes(s));
        const again = score(current(r.seq), kept, e);
        return again.score === d.score && same(again.reasons.map(reasonKey), d.reasons.map(reasonKey));
      });
      // Si con lo que recordó Meko salen el mismo puntaje y las mismas razones, lo que faltó no sumaba puntos.
      return { ...r, addedPoints: candidates.length === 0, candidates: candidates.map((set) => set.map((s) => describe(s, e))) };
    });

  // 5. Alertas o bloqueos que solo existen en local: qué señales recordadas hacían falta para llegar a 3 puntos.
  const officialFlagged = new Set(official.decisions.map((d) => d.seq));
  const localOnly = local.decisions
    .filter((d) => d.action !== "ALLOW" && !officialFlagged.has(d.seq))
    .map((d) => {
      const e = event(d.seq);
      const recalled = prior(d.seq);
      const needed = recalled.filter((s) => score(current(d.seq), recalled.filter((x) => x !== s), e).score < ALERT_AT);
      return { seq: d.seq, action: d.action, score: d.score, userId: d.userId, recalled: recalled.length, needed: needed.map((s) => describe(s, e)), maxReturnedOfNeeded: Math.max(needed.length - 1, 0) };
    });
  const officialOnly = official.decisions.filter((d) => localBySeq.get(d.seq)?.action !== d.action).map((d) => d.seq);

  const biggest = [...memory.recalls.entries()].reduce((a, b) => (b[1].length > a[1].length ? b : a));
  const result = {
    seed: SEED,
    meko: false,
    compared: `results/seed${SEED}-meko.json y public/panel-data.json (corrida oficial en Meko) contra la repetición local, que recuerda todas las señales`,
    sameFlow: { blocks: official.decisions.filter((d) => d.action === "BLOCK").length, prevented: local.prevented.size, signals: local.signals.length },
    queries: { meko: official.shared.memoryReads, local: local.memory.reads },
    decisions: { meko: official.shared.decisions, local: local.decisions.length, memoryOnlyQueries: memoryOnly.length, memoryOnlyQueriesEmptyInMeko: missingDecisions },
    memoryHits: { saved: rows.length, equal: rows.filter((r) => r.equal).length, meko: rows.reduce((a, r) => a + r.official, 0), local: rows.reduce((a, r) => a + r.local, 0), rows },
    missing,
    localOnly,
    officialOnly,
    biggestLocalRecall: { seq: biggest[0], signals: biggest[1].length },
    search: { limit: SEARCH_LIMIT, minScore: MIN_SCORE, memoriesInRun: local.memory.writes },
    note: "La versión local recuerda todo lo que toca las entidades del evento. Meko busca por parecido: devuelve hasta 40 memorias y descarta las de relevancia menor a 0.2. Cualquiera de las dos cosas explica lo que faltó; con lo grabado no se puede saber cuál.",
  };
  mkdirSync("results", { recursive: true });
  writeFileSync(OUT, JSON.stringify(result, null, 2) + "\n");

  const list = (xs: ReturnType<typeof describe>[]) => xs.map((s) => `#${s.seq} (${s.kind} de ${s.userId}, ${s.hoursBefore} h antes)`).join(", ");
  const lines = [
    `Recuperación de la memoria compartida · semilla ${SEED} · corrida oficial en Meko contra la repetición local`,
    "",
    `Mismo flujo: ${result.sameFlow.blocks} bloqueos, ${result.sameFlow.prevented} eventos impedidos y ${result.sameFlow.signals} señales iguales.`,
    `Consultas a la memoria: ${result.queries.meko} en Meko y ${result.queries.local} en local.`,
    `Decisiones: ${result.decisions.meko} en Meko y ${result.decisions.local} en local. De ${memoryOnly.length} consultas que dependían solo de la memoria, ${missingDecisions} volvieron sin una señal útil en Meko.`,
    `memoryHits iguales en ${result.memoryHits.equal} de ${rows.length} alertas y bloqueos guardados (${result.memoryHits.meko} señales recordadas en Meko, ${result.memoryHits.local} en local).`,
    ...missing.map((m) => `  #${m.seq} ${m.action}: Meko ${m.official}, local ${m.local}. ${m.candidates.length === 1 ? `Faltó ${list(m.candidates[0])}, que no sumaba puntos.` : m.candidates.length ? `Faltó uno de estos conjuntos, ninguno sumaba puntos: ${m.candidates.map(list).join(" | ")}.` : "Ningún conjunto reproduce las razones grabadas."}`),
    ...(localOnly.length ? ["Alertas o bloqueos que solo hubo en local:"] : []),
    ...localOnly.map((d) => `  #${d.seq} ${d.action} (${d.score} puntos, ${d.userId}): sin cualquiera de estas señales no llega a ${ALERT_AT} puntos, así que Meko devolvió como mucho ${d.maxReturnedOfNeeded} de ${d.needed.length}: ${list(d.needed)}.`),
    ...(officialOnly.length ? [`Decisiones de Meko que la versión local no repite: ${officialOnly.map((s) => `#${s}`).join(", ")}.`] : []),
    `La consulta local más grande devolvió ${result.biggestLocalRecall.signals} señales contando la del propio evento (#${result.biggestLocalRecall.seq}), de ${result.search.memoriesInRun} en la corrida.`,
    result.note,
    `→ ${OUT}`,
  ];
  console.log(lines.join("\n"));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
