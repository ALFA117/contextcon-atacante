import type { StreamStep } from "../agents/pipeline";
import type { Decision, Signal } from "../agents/types";

// La red del centro de control: quién quedó unido con quién por lo que los agentes escribieron. Solo la forma y el lugar de
// cada punto; el dibujo está en components/centro/. Los puntos no se mueven una vez puestos: así se puede seguir con la vista.

export type NodeKind = "user" | "device" | "net";
export type NodeState = "quiet" | "seen" | "alert" | "caught" | "released";
export interface WebNode {
  id: string; // «user:u034», «device:dev-07d33f», «subnet:185.220.101»
  kind: NodeKind;
  x: number; // de -1 a 1, con el centro en 0
  y: number;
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
  hidden: number; // cuentas o puntos que ya no cupieron
}

const RING = 60; // cuentas en el aro de afuera
const SLOTS = [0.4, 0.63].flatMap((r, ring) => {
  const n = ring ? 30 : 18;
  return Array.from({ length: n }, (_, i) => ({ r, a: ((i + (ring ? 0.5 : 0)) / n) * Math.PI * 2 }));
});
const at = (r: number, a: number) => ({ x: Math.cos(a) * r, y: Math.sin(a) * r });
const turn = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

export const netOf = (ip: string) => ip.split(".").slice(0, 3).join(".");

/** Qué señales dibujan un punto. Un cambio de correo o un retiro dicen algo de la cuenta, no de un aparato o una red. */
const DEVICE = new Set<Signal["kind"]>(["new_device", "device_shared"]);
const NET = new Set<Signal["kind"]>(["ip_bruteforce", "ip_known_bad", "foreign_fail", "foreign_login", "impossible_travel"]);
/** Razones que salen de la historia de muchas cuentas: prenden todos los hilos de ese aparato o esa red. */
const WHOLE_HUB = { device_farm: "device", device_shared: "device", slow_campaign: "net", ip_bruteforce: "net" } as const;

export class WebBuilder {
  private nodes = new Map<string, WebNode & { angle: number; slot: number }>();
  private edges = new Map<string, WebEdge>();
  private taken = new Set<number>();
  private hidden = new Set<string>();
  private readonly ring: number;

  constructor(users: string[]) {
    this.ring = Math.min(Math.max(users.length, 12), RING);
    if (users.length <= RING) for (const u of users) this.user(u);
  }

  private user(id: string): (WebNode & { angle: number }) | null {
    const key = `user:${id}`;
    const old = this.nodes.get(key);
    if (old) return old;
    const i = [...this.nodes.values()].filter((n) => n.kind === "user").length;
    if (i >= this.ring) {
      this.hidden.add(key);
      return null;
    }
    const angle = (i / this.ring) * Math.PI * 2 - Math.PI / 2;
    const node = { id: key, kind: "user" as const, ...at(0.93, angle), angle, slot: -1, state: "quiet" as const, users: 1 };
    this.nodes.set(key, node);
    return node;
  }

  /** El hueco libre más cercano a la primera cuenta que lo usó. */
  private hub(id: string, kind: "device" | "net", angle: number) {
    const old = this.nodes.get(id);
    if (old) return old;
    let best = -1;
    SLOTS.forEach((s, i) => {
      if (!this.taken.has(i) && (best < 0 || turn(s.a, angle) + s.r * 0.2 < turn(SLOTS[best].a, angle) + SLOTS[best].r * 0.2)) best = i;
    });
    if (best < 0) {
      this.hidden.add(id);
      return null;
    }
    this.taken.add(best);
    const node = { id, kind, ...at(SLOTS[best].r, SLOTS[best].a), angle: SLOTS[best].a, slot: best, state: "seen" as const, users: 0 };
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
      if (kind && u) this.join(u.id, kind === "device" ? `device:${e.deviceId}` : `subnet:${netOf(e.ip)}`, kind, u.angle, s.seq);
    }
    if (decision && decision.action !== "ALLOW") this.mark(decision, e.deviceId, netOf(e.ip));
    return true;
  }

  private join(user: string, id: string, kind: "device" | "net", angle: number, seq: number) {
    const hub = this.hub(id, kind, angle);
    if (!hub) return;
    const key = `${user}|${id}`;
    if (this.edges.has(key)) return;
    this.edges.set(key, { id: key, user, hub: id, seq, lit: false });
    hub.users++;
  }

  private mark(d: Decision, deviceId: string, net: string) {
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
  /** Una cuenta o un punto con menos de lo que tenía: apaga los hilos que ya no sostienen nada. */
  dim(user: string) {
    for (const x of this.edges.values()) if (x.user === user) x.lit = false;
  }

  snapshot(): Web {
    return {
      nodes: [...this.nodes.values()].map(({ id, kind, x, y, state, users }) => ({ id, kind, x, y, state, users })),
      edges: [...this.edges.values()].map((e) => ({ ...e })),
      hidden: this.hidden.size,
    };
  }
}
