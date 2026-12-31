import type { AuthEvent } from "../data/types";
import type { AgentName, Entity, Signal } from "../agents/types";
import { onHold, type Case, type LiveSession } from "./session";
import { netOf } from "./web";

// «Pregúntale a la memoria»: qué escribieron los agentes sobre una cuenta, un aparato, una IP o una red. No hay modelo de
// lenguaje: se busca el dato dentro de la pregunta y se responde con lo que está guardado.

export type AskKind = "user" | "device" | "ip" | "subnet";
export interface Answer {
  entity: Entity;
  kind: AskKind;
  id: string;
  signals: (Signal & { aside: boolean })[]; // la más reciente primero
  users: string[]; // otras cuentas que quedaron unidas
  hubs: Entity[]; // aparatos y redes con los que quedó unida una cuenta
  cases: Case[];
  events: number; // eventos vistos hasta ahora
  stopped: number; // de esos, los que impidió una IP o una red bloqueada
  onHold: number; // y los que se quedaron en pausa porque la cuenta ya estaba congelada
  devices: number;
  cities: string[];
  spanMs: number; // entre la primera señal y la última
  byAgent: [AgentName, number][];
  held: boolean;
}

const touches = (e: AuthEvent, kind: AskKind, id: string) => ({ user: e.userId === id, device: e.deviceId === id, ip: e.ip === id, subnet: netOf(e.ip) === id })[kind];
const clean = (s: string) => s.normalize("NFC").toLowerCase();

/** Encuentra de qué se habla: vale el dato solo («dev-07d33f») o dentro de una frase («¿qué sabes de la cuenta u034?»). */
export function findEntity(session: LiveSession, question: string): Entity | null {
  const { exact, starts } = lookup(session, question);
  // Un comienzo vale si solo hay uno: con varios se adivinaría.
  return exact ?? (starts.length === 1 ? starts[0] : null);
}

/** El dato exacto que trae la pregunta y, si no, todos los que empiezan así. */
export function lookup(session: LiveSession, question: string): { exact: Entity | null; starts: Entity[] } {
  const q = clean(question).trim().replace(/\.\*/g, "");
  if (!q) return { exact: null, starts: [] };
  const ids = new Map<string, Entity>();
  for (const { event: e } of session.steps) {
    ids.set(e.userId, `user:${e.userId}`);
    ids.set(e.deviceId, `device:${e.deviceId}`);
    ids.set(e.ip, `ip:${e.ip}`);
    ids.set(netOf(e.ip), `subnet:${netOf(e.ip)}`);
  }
  const words = new Set(q.split(/[^\p{L}\p{N}.:_@-]+/u).map((w) => w.replace(/^[.:]+|[.:]+$/g, "")));
  let exact: Entity | null = null;
  const starts: Entity[] = [];
  for (const [id, entity] of ids) {
    const k = clean(id);
    if (words.has(k) || (k.includes(" ") && q.includes(k))) exact = entity;
    else if (k.startsWith(q)) starts.push(entity);
  }
  return { exact, starts: starts.sort() };
}

export function ask(session: LiveSession, entity: Entity): Answer {
  const kind = entity.slice(0, entity.indexOf(":")) as AskKind;
  const id = entity.slice(entity.indexOf(":") + 1);
  const steps = session.steps.filter((s) => touches(s.event, kind, id));
  const seen = steps.map((s) => s.event);
  const own = session.signals.filter((s) => (kind === "user" ? s.userId === id : s.entities.includes(entity)));
  const signals = own.map((s) => ({ ...s, aside: session.memory.setAside.has(s.id) })).reverse();
  const links = session.web.edges.filter((e) => e.user === entity || e.hub === entity || (kind === "ip" && e.hub === `subnet:${netOf(id)}` && own.some((s) => `user:${s.userId}` === e.user)));
  const by = new Map<AgentName, number>();
  for (const s of own) by.set(s.agent, (by.get(s.agent) ?? 0) + 1);
  return {
    entity,
    kind,
    id,
    signals,
    users: kind === "user" ? [] : [...new Set(own.map((s) => s.userId))],
    hubs: kind === "user" ? [...new Set(links.map((l) => l.hub))] : [],
    cases: session.cases.filter((c) => touches(c.event, kind, id)),
    events: seen.length,
    stopped: steps.filter((s) => s.by !== null && !onHold(session.events, s.by)).length,
    onHold: steps.filter((s) => onHold(session.events, s.by)).length,
    devices: new Set(seen.map((e) => e.deviceId)).size,
    cities: [...new Set(seen.map((e) => e.city))],
    spanMs: own.length > 1 ? Date.parse(own.at(-1)!.ts) - Date.parse(own[0].ts) : 0,
    byAgent: [...by].sort((a, b) => b[1] - a[1]),
    held: session.isHeld(entity),
  };
}

/** De qué hay más escrito: sirve de punto de partida para preguntar. Solo aparatos y redes que tocan varias cuentas, y luego cuentas. */
export function mostRemembered(session: LiveSession, max: number): Entity[] {
  const hubs = session.web.nodes.filter((n) => n.kind !== "user" && n.users > 1).sort((a, b) => b.users - a.users);
  const users = new Map<string, number>();
  for (const s of session.signals) users.set(s.userId, (users.get(s.userId) ?? 0) + 1);
  const top = [...users].sort((a, b) => b[1] - a[1]).map(([u]) => `user:${u}`);
  return [...hubs.slice(0, Math.max(max - 2, 1)).map((n) => n.id), ...top].slice(0, max);
}
