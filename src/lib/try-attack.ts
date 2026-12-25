import { IsolatedMemory, LocalSharedMemory } from "./agents/local-memory";
import { runStream, type RunResult } from "./agents/pipeline";
import type { Action, Reason } from "./agents/types";
import type { AuthEvent, Dataset, EventType } from "./data/types";
import { CUSTOMERS, targets, WAITS, type Attack, type MoveKind } from "./try-plans";

// «Intenta robar»: arma los eventos del visitante y los pasa por las mismas reglas de la corrida publicada (runStream), una vez
// sin memoria compartida y otra con ella. Todo en el proceso: no llama a Meko ni a ningún servidor.

const HOUR = 3600_000;
const START = Date.UTC(2027, 0, 18, 18); // lunes 18-ene-2027, 12:00 en CDMX
/** Días de accesos normales antes del ataque: más de los 6 con los que se aprenden los aparatos de una cuenta. */
export const HISTORY_DAYS = 8;
const HISTORY = HISTORY_DAYS * CUSTOMERS.length;
export const TRY_ATTACK_ID = "visitante";

const CDMX = { country: "MX", city: "CDMX", lat: 19.43, lon: -99.13 };
const AMSTERDAM = { country: "NL", city: "Ámsterdam", lat: 52.37, lon: 4.9 };
const TYPE: Record<MoveKind, EventType> = { guess: "login_fail", login: "login_ok", email: "email_change", password: "password_change", payout: "payout" };

/** Los eventos del intento: primero la historia normal de los clientes y luego una por jugada. Las IP son de rangos reservados: no son de nadie. */
export function attackEvents({ moves, waitMin, origin }: Attack): AuthEvent[] {
  const drafts: Omit<AuthEvent, "seq" | "id">[] = [];
  for (let day = HISTORY_DAYS; day >= 1; day--)
    CUSTOMERS.forEach((c, i) => {
      const ts = new Date(START - day * 24 * HOUR + i * 10 * 60_000).toISOString();
      drafts.push({ ts, userId: c.name, type: "login_ok", ip: `10.10.${i}.5`, ...CDMX, deviceId: `cel-${c.name}`, attackId: null });
    });
  targets(moves).forEach((who, i) => {
    const kind = moves[i];
    drafts.push({
      ts: new Date(START + i * waitMin * 60_000).toISOString(),
      userId: CUSTOMERS[who].name,
      type: TYPE[kind],
      ...(origin === "abroad" ? { ip: "203.0.113.7", ...AMSTERDAM } : { ip: `10.20.${who}.9`, ...CDMX }),
      deviceId: "cel-ladron",
      ...(kind === "payout" ? { amount: CUSTOMERS[who].payout } : {}),
      attackId: TRY_ATTACK_ID,
    });
  });
  return drafts.map((d, seq) => ({ seq, id: `e${String(seq).padStart(5, "0")}`, ...d }));
}

/** Qué pasó con una jugada: el agente la permitió, avisó o la bloqueó; «prevented», ya no pudo hacerla por un bloqueo anterior. */
export type StepResult = "allow" | "alert" | "block" | "prevented";

export interface TryReason {
  kind: Reason["kind"];
  points: number;
  /** Jugada de donde sale la señal (desde 0): si es anterior a la que se decide, la puso la memoria. */
  move: number;
}

export interface TryDecision {
  move: number;
  score: number;
  reasons: TryReason[];
}

export interface SideResult {
  steps: StepResult[];
  stolen: number;
  attempted: number;
  /** Primer bloqueo, o null si nadie lo frenó. */
  block: TryDecision | null;
  /** Lo más cerca que estuvieron de frenarlo: la primera decisión con más puntos. Null si no vieron ninguna señal. */
  closest: TryDecision | null;
}

export interface TryResult {
  alone: SideResult;
  shared: SideResult;
}

const STEP: Record<Action, StepResult> = { ALLOW: "allow", ALERT: "alert", BLOCK: "block" };

function sideOf(events: AuthEvent[], run: RunResult): SideResult {
  const mine = events.slice(HISTORY);
  const decisions = new Map(run.decisions.map((d) => [d.seq, d]));
  const asTry = (seq: number): TryDecision => {
    const d = decisions.get(seq)!;
    const reasons = d.reasons.map((r) => ({ kind: r.kind, points: r.points, move: r.fromSeq - HISTORY })).sort((a, b) => b.points - a.points);
    return { move: seq - HISTORY, score: d.score, reasons };
  };
  const seen = mine.flatMap((e) => decisions.get(e.seq) ?? []);
  const block = seen.find((d) => d.action === "BLOCK");
  const closest = seen.filter((d) => d.score > 0).reduce<(typeof seen)[number] | null>((best, d) => (best && best.score >= d.score ? best : d), null);
  const payouts = mine.filter((e) => e.type === "payout");
  const sum = (list: AuthEvent[]) => list.reduce((s, e) => s + (e.amount ?? 0), 0);
  return {
    steps: mine.map((e) => {
      const d = decisions.get(e.seq);
      if (d) return STEP[d.action];
      return run.prevented.has(e.seq) ? "prevented" : "allow";
    }),
    attempted: sum(payouts),
    stolen: sum(payouts.filter((e) => !run.prevented.has(e.seq))),
    block: block ? asTry(block.seq) : null,
    closest: closest ? asTry(closest.seq) : null,
  };
}

export async function tryAttack(attack: Attack): Promise<TryResult> {
  const events = attackEvents(attack);
  const ds: Dataset = { seed: 0, generatedAt: events[0].ts, users: CUSTOMERS.length, events, attacks: [] };
  const alone = await runStream(ds, new IsolatedMemory());
  const shared = await runStream(ds, new LocalSharedMemory());
  return { alone: sideOf(events, alone), shared: sideOf(events, shared) };
}

/** El mismo ataque con cada espera de WAITS, en ese orden. */
export const tryWaits = (attack: Omit<Attack, "waitMin">): Promise<TryResult[]> => Promise.all(WAITS.map((waitMin) => tryAttack({ ...attack, waitMin })));
