import type { Dataset } from "../data/types";
import type { RunResult } from "./pipeline";

export interface AttackOutcome {
  id: string;
  kind: string;
  firstSeq: number;
  damageSeq: number | null;
  detectedSeq: number | null; // primera alerta o bloqueo en un evento del ataque
  blockedSeq: number | null; // primer bloqueo
  blockedBeforeDamage: boolean;
  eventsAhead: number | null; // cuántos eventos antes del daño se bloqueó
  attempted: number; // dinero que el atacante intentó sacar
  stolen: number; // dinero que sí sacó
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

export function measure(ds: Dataset, run: RunResult): Metrics {
  const victims = new Set(ds.events.filter((e) => e.attackId).map((e) => e.userId));

  const attacks: AttackOutcome[] = ds.attacks.map((a) => {
    const mine = ds.events.filter((e) => e.attackId === a.id);
    const flagged = run.decisions.filter((d) => d.attackId === a.id && d.action !== "ALLOW");
    const blocks = flagged.filter((d) => d.action === "BLOCK");
    const payouts = mine.filter((e) => e.type === "payout");
    // Un retiro no ocurre si se bloqueó, si la cuenta ya estaba congelada o si su origen estaba bloqueado.
    const stolen = payouts.filter((e) => !run.prevented.has(e.seq)).reduce((s, e) => s + (e.amount ?? 0), 0);
    const blockedSeq = blocks[0]?.seq ?? null;
    return {
      id: a.id,
      kind: a.kind,
      firstSeq: a.firstSeq,
      damageSeq: a.damageSeq,
      detectedSeq: flagged[0]?.seq ?? null,
      blockedSeq,
      blockedBeforeDamage: blockedSeq !== null && a.damageSeq !== null && blockedSeq <= a.damageSeq,
      eventsAhead: blockedSeq !== null && a.damageSeq !== null ? a.damageSeq - blockedSeq : null,
      attempted: payouts.reduce((s, e) => s + (e.amount ?? 0), 0),
      stolen,
    };
  });

  const legit = run.decisions.filter((d) => d.attackId === null);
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
    legitUsersFrozen: [...run.frozenAt.keys()].filter((u) => !victims.has(u)).length,
    decisions: run.decisions.length,
    memoryWrites: run.memory.writes,
    memoryReads: run.memory.reads,
    ms: run.ms,
  };
}

const money = (n: number) => `$${n.toLocaleString("es-MX")}`;

export function compareTable(a: Metrics, b: Metrics): string {
  const rows: [string, string, string][] = [
    ["Ataques detectados (de 5)", `${a.caught}`, `${b.caught}`],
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
