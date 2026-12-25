import type { AuthEvent } from "../data/types";
import { ALERT_AT, BLOCK_AT } from "./constants";
import type { SignalMemory } from "./memory";
import type { Pattern, Playbook } from "./playbook";
import { entitiesOf, type Action, type Decision, type Reason, type Signal } from "./types";

/** Lo que hizo una cuenta deja de pesar al día siguiente; la infraestructura del atacante (subred, aparato) no caduca. */
export const ACCOUNT_EVIDENCE_MS = 24 * 3600_000;

/** ¿Esta señal dice algo sobre el evento actual? */
function applies(s: Signal, e: AuthEvent): boolean {
  const [, ip, net] = entitiesOf(e);
  // Que alguien falle desde el extranjero el inicio de sesión de una cuenta no vuelve sospechoso a su dueño: solo cuenta contra ese origen.
  if (s.kind === "foreign_fail") return s.entities.includes(ip) || s.entities.includes(net);
  // «Retiró menos de una hora después de un cambio» describe ese retiro y nada más. Un retiro posterior dentro de esa
  // hora recibe su propia señal del vigilante; si se reusara 24 h, la regla de 1 hora se volvería de un día.
  if (s.kind === "payout_after_change") return s.seq === e.seq;
  return Date.parse(e.ts) - Date.parse(s.ts) <= ACCOUNT_EVIDENCE_MS;
}

/**
 * Junta las señales del evento actual con las que recuerda la memoria compartida y decide.
 * Cada tipo de señal cuenta una sola vez (la más grave), para que repetir lo mismo no infle el puntaje.
 * Dos patrones solo aparecen al juntar historia de varias horas y varios agentes:
 *  - campaña lenta: intentos fallidos desde una misma subred en 5+ cuentas distintas;
 *  - granja: un mismo aparato nuevo en 3+ cuentas distintas. Si todas entraron desde una misma IP que ya era su casa,
 *    suma 2 y no 3 (puede ser una tableta familiar: sola, con el aparato nuevo, llega a alerta y no a bloqueo), y no se
 *    suma si el vigilante ya contó ese mismo aparato en su ventana desde esa IP.
 */
export function score(current: Signal[], recalled: Signal[], e: AuthEvent, known: Pattern | null = null): { score: number; reasons: Reason[] } {
  const all = new Map<string, Signal>();
  [...recalled, ...current].forEach((s) => all.set(s.id, s));
  const sigs = [...all.values()];
  const reasons: Reason[] = [];

  const best = new Map<string, Signal>();
  for (const s of sigs) {
    if (!applies(s, e)) continue;
    const prev = best.get(s.kind);
    if (!prev || s.severity > prev.severity || (s.severity === prev.severity && s.seq > prev.seq)) best.set(s.kind, s);
  }
  for (const s of best.values()) reasons.push({ kind: s.kind, points: s.severity, agent: s.agent, fromSeq: s.seq, detail: s.text });

  const net = `subnet:${e.ip.split(".").slice(0, 3).join(".")}`;
  const slow = sigs.filter((s) => s.kind === "foreign_fail" && s.entities.includes(net));
  const slowUsers = new Set(slow.map((s) => s.userId));
  const spanH = slow.length ? (Math.max(...slow.map((s) => Date.parse(s.ts))) - Math.min(...slow.map((s) => Date.parse(s.ts)))) / 3600_000 : 0;
  if (slowUsers.size >= 5 && spanH >= 1) {
    const first = Math.min(...slow.map((s) => s.seq));
    reasons.push({ kind: "slow_campaign", points: 3, agent: "investigador", fromSeq: first, detail: `La subred ${net.slice(7)} ha fallado en ${slowUsers.size} cuentas distintas desde el evento #${first}: en ${Math.round(spanH)} horas: es una campaña lenta.`, entity: net });
  }

  const dev = `device:${e.deviceId}`;
  const farm = sigs.filter((s) => s.kind === "new_device" && s.entities.includes(dev));
  const farmUsers = new Set(farm.map((s) => s.userId));
  // Una señal sin IP (grabada antes de que existiera el campo) cuenta como de otra IP: así la regla queda como siempre.
  const farmIps = new Set(farm.map((s) => s.ip));
  const sharedHere = sigs.filter((s) => s.kind === "device_shared" && s.entities.includes(dev) && applies(s, e));
  const home = farmIps.size === 1 && !farmIps.has(undefined) && farm.every((s) => s.homeIp === true) && !sharedHere.some((s) => s.severity === 3);
  const oneIp = home ? [...farmIps][0] : null;
  if (farmUsers.size >= 3 && !(oneIp && sharedHere.length)) {
    const first = Math.min(...farm.map((s) => s.seq));
    reasons.push(
      oneIp
        ? { kind: "device_farm", points: 2, agent: "investigador", fromSeq: first, detail: `El aparato ${e.deviceId} apareció como nuevo en ${farmUsers.size} cuentas distintas desde el evento #${first}, siempre desde la IP ${oneIp}, que cada cuenta ya usaba: puede ser un aparato de la familia, por eso suma 2 puntos y no 3.`, entity: dev }
        : { kind: "device_farm", points: 3, agent: "investigador", fromSeq: first, detail: `El aparato ${e.deviceId} apareció como nuevo en ${farmUsers.size} cuentas distintas desde el evento #${first}: es una granja de dispositivos.`, entity: dev },
    );
  }

  // Semanas anteriores: 3 puntos no bastan para bloquear; hace falta además una señal de hoy.
  if (known) {
    reasons.push({ kind: "known_pattern", points: 3, agent: "investigador", fromSeq: e.seq, detail: `${known.entity.replace(":", " ")} ya es un patrón confirmado (${known.kind}) de ${known.week}, decisión #${known.seq} de esa semana: la banda volvió.`, entity: known.entity });
  }

  return { score: reasons.reduce((a, r) => a + r.points, 0), reasons };
}

export class Investigator {
  readonly name = "investigador" as const;
  constructor(
    private readonly memory: SignalMemory,
    private readonly playbook?: Playbook,
  ) {}

  /** Devuelve una decisión o null si no hizo falta investigar. */
  async investigate(e: AuthEvent, current: Signal[]): Promise<Decision | null> {
    const entities = entitiesOf(e);
    const sensitive = e.type !== "login_fail" && e.type !== "login_ok";
    // Solo investiga lo que trae una señal nueva o lo que mueve dinero o la seguridad de la cuenta.
    const known = (await this.playbook?.match(e)) ?? null;
    if (current.length === 0 && !sensitive && !known) return null;
    const recalled = this.memory.mightKnow(entities) ? await this.memory.recall(entities, e.seq) : [];
    if (current.length === 0 && recalled.length === 0 && !known) return null;
    const memoryHits = recalled.filter((s) => s.seq < e.seq).length;
    const { score: points, reasons } = score(current, recalled, e, known);
    const action: Action = points >= BLOCK_AT ? "BLOCK" : points >= ALERT_AT ? "ALERT" : "ALLOW";
    return { seq: e.seq, eventId: e.id, userId: e.userId, eventType: e.type, action, score: points, reasons, memoryHits };
  }
}
