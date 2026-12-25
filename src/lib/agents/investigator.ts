// The Investigator: the only agent that reads the shared memory. When an event brings a new signal, or
// moves money or changes the account, it recalls earlier signals about the same account, IP, subnet or device, adds up fixed
// points (each kind of signal counts once) and decides: 3 points alert, 4 block. It also finds the two patterns that no
// 2-hour window can hold: the slow campaign and the device farm. Rules only, no language model.
import type { AuthEvent } from "../data/types";
import { ALERT_AT, BLOCK_AT, FAMILY_MAX } from "./constants";
import type { SignalMemory } from "./memory";
import type { Pattern, Playbook } from "./playbook";
import { entitiesOf, type Action, type Decision, type Reason, type Signal } from "./types";

/** Lo que hizo una cuenta deja de pesar al día siguiente; la infraestructura del atacante (subred, aparato) no caduca. */
export const ACCOUNT_EVIDENCE_MS = 24 * 3600_000;

/** ¿Esta señal dice algo sobre el evento actual? `fresh`: el evento usa un aparato que fue nuevo para la cuenta en las últimas 24 h. */
function applies(s: Signal, e: AuthEvent, fresh: boolean): boolean {
  const [, ip, net] = entitiesOf(e);
  // Que alguien falle desde el extranjero el inicio de sesión de una cuenta no vuelve sospechoso a su dueño: solo cuenta contra ese origen.
  if (s.kind === "foreign_fail") return s.entities.includes(ip) || s.entities.includes(net);
  // La fuerza bruta señala a esa IP, no a sus vecinos ni a la cuenta que atacó: si no, bastarían 6 contraseñas falladas para
  // congelar a los clientes de la misma /24. Un vecino solo la hereda si además llega con un aparato recién estrenado: es lo
  // que hace quien falla desde una IP y entra desde la de al lado.
  if ((s.kind === "ip_bruteforce" || s.kind === "ip_known_bad") && !s.entities.includes(ip) && !(fresh && s.entities.includes(net))) return false;
  // «Retiró menos de una hora después de un cambio» describe ese retiro y nada más. Un retiro posterior dentro de esa
  // hora recibe su propia señal del vigilante; si se reusara 24 h, la regla de 1 hora se volvería de un día.
  if (s.kind === "payout_after_change") return s.seq === e.seq;
  return Date.parse(e.ts) - Date.parse(s.ts) <= ACCOUNT_EVIDENCE_MS;
}

/**
 * El aviso de «posible familia» (device_shared de 2 puntos) vale solo en casa: si ese mismo aparato aparece después
 * desde otra IP, ya no parece la tableta de la sala y vuelve a sumar 3.
 */
const leftHome = (s: Signal, e: AuthEvent) => s.kind === "device_shared" && s.severity === 2 && s.entities.includes(`device:${e.deviceId}`) && s.ip !== e.ip;
const pointsOf = (s: Signal, e: AuthEvent) => (leftHome(s, e) ? 3 : s.severity);

/**
 * Junta las señales del evento actual con las que recuerda la memoria compartida y decide.
 * Cada tipo de señal cuenta una sola vez (la más grave), para que repetir lo mismo no infle el puntaje.
 * Dos patrones solo aparecen al juntar historia de muchas cuentas durante horas, más de lo que cabe en la ventana de un vigilante:
 *  - campaña lenta: intentos fallidos desde una misma subred en 5+ cuentas distintas;
 *  - granja: un mismo aparato nuevo en 3+ cuentas distintas. Si todas entraron desde una misma IP que ya era su casa
 *    y el evento actual también llega desde ahí, y no pasan de FAMILY_MAX, suma 2 y no 3 (puede ser una tableta familiar: sola, con el aparato nuevo, llega a alerta y no a bloqueo), y no se
 *    suma si el vigilante ya contó ese aparato, u otro de la misma casa, en su ventana desde esa IP.
 */
export function score(current: Signal[], recalled: Signal[], e: AuthEvent, known: Pattern | null = null): { score: number; reasons: Reason[] } {
  const all = new Map<string, Signal>();
  [...recalled, ...current].forEach((s) => all.set(s.id, s));
  const sigs = [...all.values()];
  const reasons: Reason[] = [];

  const fresh = sigs.some((s) => s.kind === "new_device" && s.userId === e.userId && s.entities.includes(`device:${e.deviceId}`) && Date.parse(e.ts) - Date.parse(s.ts) <= ACCOUNT_EVIDENCE_MS);
  const best = new Map<string, Signal>();
  for (const s of sigs) {
    if (!applies(s, e, fresh)) continue;
    const prev = best.get(s.kind);
    // Con los puntos que valen para este evento: si no, el aviso de otra tableta en casa taparía el de la que ya salió.
    const [now, before] = [pointsOf(s, e), prev ? pointsOf(prev, e) : 0];
    if (!prev || now > before || (now === before && s.seq > prev.seq)) best.set(s.kind, s);
  }
  for (const s of best.values()) {
    const away = leftHome(s, e);
    reasons.push({ kind: s.kind, points: pointsOf(s, e), agent: s.agent, fromSeq: s.seq, detail: away ? `${s.text} Pero este evento llega desde otra IP (${e.ip}), por eso suma 3 puntos y no 2.` : s.text });
  }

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
  // La excepción exige que el evento actual también venga de esa única IP. Una señal sin IP (grabada antes de que
  // existiera el campo) cuenta como de otra IP: así la regla queda como siempre.
  const farmIps = new Set(farm.map((s) => s.ip));
  const sharedHere = sigs.filter((s) => s.kind === "device_shared" && s.entities.includes(dev) && applies(s, e, fresh));
  const home = farmUsers.size <= FAMILY_MAX && farmIps.size === 1 && farmIps.has(e.ip) && farm.every((s) => s.homeIp === true) && !sharedHere.some((s) => s.severity === 3);
  const oneIp = home ? [...farmIps][0] : null;
  // Una familia que estrena dos tabletas el mismo día es una sola sospecha: no suma el aviso de una y la granja de la otra.
  const shared = best.get("device_shared");
  const familySeen = !!shared && pointsOf(shared, e) === 2 && shared.ip === e.ip;
  if (farmUsers.size >= 3 && !(oneIp && (sharedHere.length || familySeen))) {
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
