import type { AttackOutcome, Metrics } from "./agents/metrics";
import type { RunResult } from "./agents/pipeline";
import type { TraceMeta } from "./agents/trace";
import type { AgentName, Entity, Reason, SignalKind } from "./agents/types";
import type { AttackTruth, AuthEvent, Dataset } from "./data/types";

// Formato de public/panel-data.json y public/runs/*.json. Lo escribe scripts/run.ts con --panel y lo lee el panel,
// los dos con estos tipos: si cambia el orden de una tupla o aparece otro tipo de señal, tsc lo detecta en la CI.

export type Ev = [seq: number, ts: string, userId: string, type: AuthEvent["type"], city: string, country: string, ip: string, deviceId: string, amount: number, attackId: string | null];

export type Sig = [seq: number, kind: SignalKind, agent: AgentName, severity: 1 | 2 | 3, entities: Entity[]];

/** Una razón tal como se publica: sin `entity`, que solo usa el flujo para decidir qué bloquear. */
export type PanelReason = Pick<Reason, "kind" | "points" | "agent" | "fromSeq" | "detail">;

export interface PanelDecision {
  seq: number;
  action: "BLOCK" | "ALERT";
  score: number;
  reasons: PanelReason[];
  memoryHits: number;
  explanation: string | null;
  trace?: TraceMeta | null;
}

/** Decisión ALLOW: evento, puntos y razones. Sin explicación ni traza: no se le pide al modelo ni se guarda en Meko. */
export type Allowed = [seq: number, score: number, reasons: PanelReason[]];

/**
 * Resultado por ataque con la forma de la corrida grabada en Meko (public/panel-data.json). El bloqueo que evitó el retiro
 * y los pasos del atacante no van aquí: el panel los calcula con los eventos y las decisiones, igual en las tres corridas.
 */
export type PanelAttackOutcome = Omit<AttackOutcome, "decisiveBlockSeq" | "attackStepsAhead">;
export type PanelMetrics = Omit<Metrics, "attacks"> & { attacks: PanelAttackOutcome[] };

export interface PanelRun {
  label: string;
  metrics: PanelMetrics;
  prevented: number[];
  signals: Sig[];
  decisions: PanelDecision[];
  /** Solo en las corridas locales (public/runs/*.json). La corrida 42 en Meko se grabó antes y no lo trae. */
  allowed?: Allowed[];
}

export type Attack = AttackTruth;

export interface PanelData {
  seed: number;
  source: { meko: boolean; conversationId?: string; datapackId?: string };
  explainModel: string | null;
  explainTotals: { calls: number; inputTokens: number; outputTokens: number; kbSearches: number; traces: number; artifacts: number } | null;
  events: Ev[];
  attacks: Attack[];
  isolated: PanelRun;
  shared: PanelRun;
}

const reason = ({ kind, points, agent, fromSeq, detail }: Reason): PanelReason => ({ kind, points, agent, fromSeq, detail });

const attackOutcome = (a: AttackOutcome): PanelAttackOutcome => ({
  id: a.id,
  kind: a.kind,
  firstSeq: a.firstSeq,
  damageSeq: a.damageSeq,
  detectedSeq: a.detectedSeq,
  blockedSeq: a.blockedSeq,
  blockedBeforeDamage: a.blockedBeforeDamage,
  eventsAhead: a.eventsAhead,
  attempted: a.attempted,
  stolen: a.stolen,
});

/** Una corrida para el panel. `explanations` son los textos del paso explicador por evento (solo los de esta corrida). */
export function toPanelRun(run: RunResult, m: Metrics, explanations: Record<number, string> = {}): PanelRun {
  const decisions: PanelDecision[] = [];
  const allowed: Allowed[] = [];
  for (const d of run.decisions) {
    const reasons = d.reasons.map(reason);
    if (d.action === "ALLOW") allowed.push([d.seq, d.score, reasons]);
    else decisions.push({ seq: d.seq, action: d.action, score: d.score, reasons, memoryHits: d.memoryHits, explanation: explanations[d.seq] ?? null });
  }
  return {
    label: m.label,
    metrics: { ...m, attacks: m.attacks.map(attackOutcome) },
    prevented: [...run.prevented],
    signals: run.signals.map((s): Sig => [s.seq, s.kind, s.agent, s.severity, s.entities]),
    decisions,
    allowed,
  };
}

export interface PanelInput {
  ds: Dataset;
  limit?: number;
  isolated: [RunResult, Metrics];
  shared: [RunResult, Metrics];
  source: PanelData["source"];
  explainModel: string | null;
  explainTotals: PanelData["explainTotals"];
  explanations?: Record<number, string>; // de la corrida con memoria, que es la que se explica
}

/** Todo el archivo del panel: eventos, ataques y las dos corridas (sin memoria compartida y con ella). */
export function toPanelData({ ds, limit, isolated, shared, source, explainModel, explainTotals, explanations = {} }: PanelInput): PanelData {
  return {
    seed: ds.seed,
    source,
    explainModel,
    explainTotals,
    events: (limit ? ds.events.slice(0, limit) : ds.events).map((e): Ev => [e.seq, e.ts, e.userId, e.type, e.city, e.country, e.ip, e.deviceId, e.amount ?? 0, e.attackId]),
    attacks: ds.attacks,
    isolated: toPanelRun(...isolated),
    shared: toPanelRun(...shared, explanations),
  };
}
