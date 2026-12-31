import type { StreamStep } from "../agents/pipeline";
import type { Decision, Signal } from "../agents/types";

// El telar del centro de control: las cuentas en una columna al centro, las redes a la izquierda y los aparatos a la derecha.
// Un hilo aparece cuando un agente escribe una señal que une una cuenta con uno de ellos. Cada punto conserva su lugar desde
// que aparece, para que se pueda seguir con la vista. Aquí van la forma y las posiciones; el dibujo está en components/centro/.

export type NodeKind = "user" | "device" | "net";
export type NodeState = "quiet" | "seen" | "alert" | "caught" | "released";
export interface WebNode {
  id: string; // «user:u034», «device:dev-07d33f», «subnet:185.220.101»
  kind: NodeKind;
  y: number; // de 0 (arriba) a 1 (abajo), dentro de su columna
  state: NodeState;
  users: number; // cuentas que toca (aparatos y redes)
}
export interface WebEdge {
  id: string;
  user: string;
  hub: string;
  seq: number; // cuándo apareció
  lit: boolean; // la usó el Investigador para avisar o bloquear
}
export interface Web {
  nodes: WebNode[];
  edges: WebEdge[];
  rows: number; // renglones de la columna de cuentas
  hidden: number; // puntos que ya no cupieron
}

const ROWS = 60; // cuentas a la vista como máximo
const SLOTS = 22; // aparatos o redes por lado: caben con su nombre escrito

export const netOf = (ip: string) => ip.split(".").slice(0, 3).join(".");

/** Qué señales tejen un hilo. Un cambio de correo o un retiro dicen algo de la cuenta, no de un aparato o una red. */
const DEVICE = new Set<Signal["kind"]>(["new_device", "device_shared"]);
const NET = new Set<Signal["kind"]>(["ip_bruteforce", "ip_known_bad", "foreign_fail", "foreign_login", "impossible_travel"]);
/** Razones que salen de la historia de muchas cuentas: prenden todos los hilos de ese aparato o esa red. */
const WHOLE_HUB = { device_farm: "device", device_shared: "device", slow_campaign: "net", ip_bruteforce: "net" } as const;

export class WebBuilder {
  private nodes = new Map<string, WebNode>();
  private edges = new Map<string, WebEdge>();
  private taken = { device: new Set<number>(), net: new Set<number>() };
  private hidden = new Set<string>();
  private readonly rows: number;
  private placed = 0;

  constructor(users: string[]) {
    this.rows = Math.min(Math.max(users.length, 12), ROWS);
    // Si caben todas, están desde el principio en orden; si no, cada una toma su renglón cuando deja su primera señal.
    if (users.length <= ROWS) for (const u of users) this.user(u);
  }

  private user(id: string): WebNode | null {
    const key = `user:${id}`;
    const old = this.nodes.get(key);
    if (old) return old;
    if (this.placed >= this.rows) {
      this.hidden.add(key);
      return null;
    }
    const node: WebNode = { id: key, kind: "user", y: (this.placed++ + 0.5) / this.rows, state: "quiet", users: 1 };
    this.nodes.set(key, node);
    return node;
  }

  /** El lugar libre más cercano a la altura de la primera cuenta que lo usó. */
  private hub(id: string, kind: "device" | "net", y: number): WebNode | null {
    const old = this.nodes.get(id);
    if (old) return old;
    const free = Array.from({ length: SLOTS }, (_, i) => i).filter((i) => !this.taken[kind].has(i));
    if (!free.length) {
      this.hidden.add(id);
      return null;
    }
    const at = (i: number) => (i + 0.5) / SLOTS;
    const slot = free.reduce((best, i) => (Math.abs(at(i) - y) < Math.abs(at(best) - y) ? i : best));
    this.taken[kind].add(slot);
    const node: WebNode = { id, kind, y: at(slot), state: "seen", users: 0 };
    this.nodes.set(id, node);
    return node;
  }

  /** Devuelve true si algo cambió en el dibujo. */
  add({ event: e, signals, decision }: StreamStep): boolean {
    if (!signals.length && (!decision || decision.action === "ALLOW")) return false;
    const u = this.user(e.userId);
    if (u?.state === "quiet" && signals.length) u.state = "seen";
    for (const s of signals) {
      const kind = DEVICE.has(s.kind) ? "device" : NET.has(s.kind) ? "net" : null;
      // Entrar desde otro país no une a nadie por sí solo (un cliente de viaje estrena red en cada acceso): solo si esa red ya estaba.
      if (s.kind === "foreign_login" && !this.nodes.has(`subnet:${netOf(e.ip)}`)) continue;
      if (kind && u) this.join(u.id, kind === "device" ? `device:${e.deviceId}` : `subnet:${netOf(e.ip)}`, kind, u.y, s.seq);
    }
    if (decision && decision.action !== "ALLOW") this.mark(decision, e.deviceId, netOf(e.ip));
    return true;
  }

  private join(user: string, id: string, kind: "device" | "net", y: number, seq: number) {
    const hub = this.hub(id, kind, y);
    if (!hub) return;
    const key = `${user}|${id}`;
    if (this.edges.has(key)) return;
    this.edges.set(key, { id: key, user, hub: id, seq, lit: false });
    hub.users++;
  }

  /** Lo que usó una decisión: prende sus hilos y señala la cuenta, el aparato o la red. */
  mark(d: Decision, deviceId: string, net: string) {
    const user = `user:${d.userId}`;
    const hubs = { device: `device:${deviceId}`, net: `subnet:${net}` };
    const caught = d.action === "BLOCK";
    const to: NodeState = caught ? "caught" : "alert";
    const paint = (id: string) => {
      const n = this.nodes.get(id);
      if (n && n.state !== "caught") n.state = to;
    };
    for (const r of d.reasons) {
      const whole = r.kind in WHOLE_HUB ? hubs[WHOLE_HUB[r.kind as keyof typeof WHOLE_HUB]] : null;
      const hub = whole ?? (DEVICE.has(r.kind as Signal["kind"]) ? hubs.device : NET.has(r.kind as Signal["kind"]) ? hubs.net : null);
      if (r.kind === "known_pattern" && r.entity) paint(r.entity.replace(/^ip:(.*)\.\d+$/, "subnet:$1"));
      if (!hub) continue;
      paint(hub);
      for (const x of this.edges.values()) if (x.hub === hub && (whole || x.user === user)) x.lit = true;
    }
    // En un intento fallido la cuenta es la víctima: se marca el origen, no a ella.
    if (d.eventType !== "login_fail") paint(user);
  }

  /** El analista decidió: la cuenta queda libre, o vuelve a quedar atrapada. */
  set(id: string, state: NodeState) {
    const n = this.nodes.get(id);
    if (n) n.state = state;
  }
  state(id: string): NodeState | undefined {
    return this.nodes.get(id)?.state;
  }
  /** Una cuenta o un punto con menos de lo que tenía: apaga los hilos que ya no sostienen nada. */
  dim(user: string) {
    for (const x of this.edges.values()) if (x.user === user) x.lit = false;
  }

  snapshot(): Web {
    return {
      nodes: [...this.nodes.values()].map((n) => ({ ...n })),
      edges: [...this.edges.values()].map((e) => ({ ...e })),
      rows: this.rows,
      hidden: this.hidden.size,
    };
  }
}
