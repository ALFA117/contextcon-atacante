import type { AttackTruth, AuthEvent } from "../data/types";
import { money } from "../format";
import type { RunResult } from "./pipeline";
import type { Action } from "./types";

/**
 * La respuesta correcta con la que se mide: los eventos con su etiqueta (attackId) y dónde empieza y daña cada ataque.
 * Un Dataset del generador sirve tal cual; con eventos propios, src/lib/data/events-file.ts la arma desde las etiquetas.
 */
export interface Truth {
  events: AuthEvent[];
  attacks: Array<Pick<AttackTruth, "id" | "firstSeq" | "damageSeq"> & { kind: string }>;
}

export interface AttackOutcome {
  id: string;
  kind: string;
  firstSeq: number;
  damageSeq: number | null;
  detectedSeq: number | null; // primera alerta o bloqueo en un evento del ataque
  blockedSeq: number | null; // primer bloqueo
  blockedBeforeDamage: boolean; // el primer retiro no ocurrió porque se bloqueó un evento de este ataque
  eventsAhead: number | null; // cuántos eventos del flujo (de todos los clientes) hubo entre el primer bloqueo y el daño
  attempted: number; // dinero que el atacante intentó sacar
  stolen: number; // dinero que sí sacó
  decisiveBlockSeq: number | null; // bloqueo que impidió el primer retiro (null si el retiro ocurrió o no hubo retiro)
  attackStepsAhead: number | null; // pasos del propio atacante desde ese bloqueo (incluido) hasta el retiro
}

export interface Metrics {
  label: string;
  seed: number;
  attacks: AttackOutcome[];
  caught: number;
  blockedInTime: number;
  attempted: number;
  stolen: number;
  falseAlerts: number;
  falseBlocks: number;
  legitUsersFrozen: number;
  decisions: number;
  memoryWrites: number;
  memoryReads: number;
  ms: number;
}

export function measure(ds: Truth, run: RunResult): Metrics {
  // Una cuenta es víctima desde el primer evento en que el atacante hizo algo más que fallar la contraseña (entrar,
  // cambiar datos o retirar). Congelarla antes, o congelar a alguien a quien un extraño solo le falló la contraseña,
  // es congelar a un cliente honesto.
  const attackerSince = new Map<string, number>();
  for (const e of ds.events) if (e.attackId && e.type !== "login_fail" && !attackerSince.has(e.userId)) attackerSince.set(e.userId, e.seq);
  // La etiqueta sale del evento, nunca de la decisión: el Investigador no la conoce.
  const label = (seq: number) => {
    const e = ds.events[seq];
    if (e?.seq !== seq) throw new Error(`El evento #${seq} no está en su lugar: los eventos deben ir numerados desde 0 y en orden.`);
    return e.attackId;
  };

  const attacks: AttackOutcome[] = ds.attacks.map((a) => {
    const mine = ds.events.filter((e) => e.attackId === a.id);
    const flagged = run.decisions.filter((d) => d.action !== "ALLOW" && label(d.seq) === a.id);
    const blocks = flagged.filter((d) => d.action === "BLOCK");
    const payouts = mine.filter((e) => e.type === "payout");
    // Un retiro no ocurre si se bloqueó, si la cuenta ya estaba congelada o si su origen estaba bloqueado.
    const stolen = payouts.filter((e) => !run.prevented.has(e.seq)).reduce((s, e) => s + (e.amount ?? 0), 0);
    const blockedSeq = blocks[0]?.seq ?? null;
    // El primer bloqueo no siempre es el que evitó el retiro (la campaña lenta vuelve desde otra IP): se pregunta al flujo cuál fue.
    const damage = a.damageSeq;
    const decisiveBlockSeq = damage === null ? null : (run.preventedBy.get(damage) ?? null);
    return {
      id: a.id,
      kind: a.kind,
      firstSeq: a.firstSeq,
      damageSeq: a.damageSeq,
      detectedSeq: flagged[0]?.seq ?? null,
      blockedSeq,
      // No basta con un bloqueo anterior en otra cuenta (la granja sigue en las demás), ni cuenta un retiro que se evitó
      // de suerte, por congelar a la víctima en un evento legítimo: el bloqueo que lo impidió debe ser de este ataque.
      blockedBeforeDamage: decisiveBlockSeq !== null && label(decisiveBlockSeq) === a.id,
      eventsAhead: blockedSeq !== null && a.damageSeq !== null ? a.damageSeq - blockedSeq : null,
      attempted: payouts.reduce((s, e) => s + (e.amount ?? 0), 0),
      stolen,
      decisiveBlockSeq,
      attackStepsAhead: decisiveBlockSeq === null || damage === null ? null : mine.filter((e) => e.seq >= decisiveBlockSeq && e.seq < damage).length,
    };
  });

  const legit = run.decisions.filter((d) => label(d.seq) === null);
  return {
    label: run.label,
    seed: run.seed,
    attacks,
    caught: attacks.filter((a) => a.detectedSeq !== null).length,
    blockedInTime: attacks.filter((a) => a.blockedBeforeDamage).length,
    attempted: attacks.reduce((s, a) => s + a.attempted, 0),
    stolen: attacks.reduce((s, a) => s + a.stolen, 0),
    falseAlerts: legit.filter((d) => d.action === "ALERT").length,
    falseBlocks: legit.filter((d) => d.action === "BLOCK").length,
    legitUsersFrozen: [...run.frozenAt].filter(([u, at]) => at < (attackerSince.get(u) ?? Infinity)).length,
    decisions: run.decisions.length,
    memoryWrites: run.memory.writes,
    memoryReads: run.memory.reads,
    ms: run.ms,
  };
}

export function compareTable(a: Metrics, b: Metrics): string {
  const rows: [string, string, string][] = [
    [`Ataques detectados (de ${a.attacks.length})`, `${a.caught}`, `${b.caught}`],
    ["Frenados antes del primer retiro", `${a.blockedInTime}`, `${b.blockedInTime}`],
    ["Dinero robado", money(a.stolen), money(b.stolen)],
    ["Dinero que intentaron sacar", money(a.attempted), money(b.attempted)],
    ["Alertas falsas", `${a.falseAlerts}`, `${b.falseAlerts}`],
    ["Bloqueos falsos", `${a.falseBlocks}`, `${b.falseBlocks}`],
    ["Usuarios legítimos congelados", `${a.legitUsersFrozen}`, `${b.legitUsersFrozen}`],
    ["Consultas a memoria", `${a.memoryReads}`, `${b.memoryReads}`],
    ["Señales guardadas", `${a.memoryWrites}`, `${b.memoryWrites}`],
  ];
  const cell = (o: AttackOutcome) =>
    o.blockedSeq !== null
      ? `bloqueado en #${o.blockedSeq}${o.eventsAhead === null ? "" : o.eventsAhead >= 0 ? ` (${o.eventsAhead} eventos antes del daño)` : ` (${-o.eventsAhead} eventos después del primer retiro)`}${o.stolen ? `, robó ${money(o.stolen)}` : ""}`
      : o.detectedSeq !== null
        ? `solo alerta en #${o.detectedSeq}, robó ${money(o.stolen)}`
        : `no lo vio, robó ${money(o.stolen)}`;
  const head = `| Métrica | ${a.label} | ${b.label} |\n|---|---|---|`;
  const attackRows = a.attacks.map((x, i) => `| ${x.id} | ${cell(x)} | ${cell(b.attacks[i])} |`);
  return [head, ...rows.map((r) => `| ${r.join(" | ")} |`), `| **Por ataque** | | |`, ...attackRows].join("\n");
}

/** Para eventos sin etiquetas (attackId): qué hizo cada corrida, sin decir qué era ataque. */
export function decisionsTable(events: AuthEvent[], a: RunResult, b: RunResult): string {
  const count = (r: RunResult, action: Action) => r.decisions.filter((d) => d.action === action).length;
  const stopped = (r: RunResult) => {
    const payouts = events.filter((e) => e.type === "payout" && r.prevented.has(e.seq));
    return payouts.length ? `${payouts.length} (${money(payouts.reduce((s, e) => s + (e.amount ?? 0), 0))})` : "0";
  };
  const rows: [string, (r: RunResult) => string | number][] = [
    ["Bloqueos", (r) => count(r, "BLOCK")],
    ["Alertas", (r) => count(r, "ALERT")],
    ["Eventos impedidos", (r) => r.prevented.size],
    ["Retiros detenidos", stopped],
    ["Cuentas congeladas", (r) => r.frozenAt.size],
    ["Consultas a memoria", (r) => r.memory.reads],
    ["Señales guardadas", (r) => r.memory.writes],
  ];
  return [`| Métrica | ${a.label} | ${b.label} |`, "|---|---|---|", ...rows.map(([name, f]) => `| ${name} | ${f(a)} | ${f(b)} |`)].join("\n");
}
