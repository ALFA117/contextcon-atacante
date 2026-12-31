import type { AgentName, Signal } from "../agents/types";
import { returnOutcome, weekTwo, type ReturnOutcome } from "../agents/week2";
import { generateDataset } from "../data/generator";
import type { AuthEvent } from "../data/types";
import type { StreamStep } from "../agents/pipeline";
import type { Pattern } from "../agents/patterns";
import type { Attack } from "../try-plans";
import { VISITOR } from "./attack";
import { LiveSession, type Case, type VisitorAttack } from "./session";
import type { Web } from "./web";

// El reloj del centro de control. Lo que no dice nada pasa rápido y lo importante se detiene un momento, para que se alcance
// a leer quién vio qué. React solo recibe fotos (Snapshot): nunca toca la sesión mientras se dibuja.

export type Status = "idle" | "playing" | "paused" | "ended";
export type Speed = "normal" | "fast";
export type Source = "run" | "week2" | "file";

export interface AgentView {
  name: AgentName;
  wrote: number;
  last: Signal | null;
  active: boolean; // habló en el evento que está en pantalla
}
/** Un evento que dejó algo, o varios seguidos sin novedad. */
export interface FeedRow {
  step: StreamStep; // el primero del grupo
  quiet: number; // 0: el evento habla por sí mismo
}
export interface Snapshot {
  status: Status;
  speed: Speed;
  source: Source;
  labeled: boolean;
  events: AuthEvent[]; // todos, también los que faltan
  pos: number;
  now: StreamStep | null; // el evento en pantalla
  focus: StreamStep | null; // el último que dejó algo que contar
  recent: StreamStep[]; // el más nuevo primero
  feed: FeedRow[]; // lo mismo, con lo que no dice nada junto en un renglón
  agents: AgentView[];
  web: Web;
  cases: Case[]; // el más nuevo primero
  known: readonly Pattern[];
  signals: number;
  stolen: number;
  stolenAlone: number;
  visitor: VisitorAttack | null;
  back: { knew: ReturnOutcome; forgot: ReturnOutcome } | null; // semana 2: qué logró la banda, con y sin lo aprendido
}

const WATCHERS: AgentName[] = ["vigilante-login", "vigilante-dispositivos", "vigilante-comportamiento"];
const TICK = 50;
const ROWS = 60; // renglones de la tabla de eventos
const PACE = { normal: { batch: 4, signal: 700, visitor: 1100, case: 2200 }, fast: { batch: 24, signal: 60, visitor: 260, case: 500 } } satisfies Record<Speed, Record<string, number>>;
const WEEK = 7 * 24 * 3600_000;

const isVisitor = (e: AuthEvent) => e.attackId?.startsWith(VISITOR) ?? false;
const isCase = (s: StreamStep) => !!s.decision && s.decision.action !== "ALLOW";
const speaks = (s: StreamStep) => s.signals.length > 0 || isCase(s);

export class LiveStore {
  session: LiveSession;
  private source: Source = "run";
  private status: Status = "idle";
  private speed: Speed = "normal";
  private focus: StreamStep | null = null;
  private back: Snapshot["back"] = null;
  private snap: Snapshot;
  private listeners = new Set<() => void>();
  private timer: ReturnType<typeof setTimeout> | null = null;
  private queue: Promise<unknown> = Promise.resolve();
  private readonly week1 = generateDataset({ seed: 42 });

  constructor() {
    this.session = this.fresh();
    this.snap = this.take();
  }

  subscribe = (cb: () => void) => {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  };
  getSnapshot = () => this.snap;

  private fresh() {
    return new LiveSession({ events: this.week1.events, attacks: this.week1.attacks, labeled: true });
  }

  private take(): Snapshot {
    const s = this.session;
    const now = s.steps.at(-1) ?? null;
    const talking = new Set(now?.signals.map((x) => x.agent));
    if (now?.decision) talking.add("investigador");
    const decided = s.cases.at(-1);
    return {
      status: this.status,
      speed: this.speed,
      source: this.source,
      labeled: s.labeled,
      pos: s.pos,
      events: s.events,
      now,
      focus: this.focus,
      recent: s.steps.slice(-ROWS).reverse(),
      feed: this.feed(),
      agents: [
        ...WATCHERS.map((name) => ({ name, ...s.agent(name), active: talking.has(name) })),
        { name: "investigador", wrote: s.cases.length, last: null, active: !!now && decided?.seq === now.event.seq },
      ],
      web: s.web,
      cases: [...s.cases].reverse(),
      known: s.known,
      signals: s.signals.length,
      stolen: s.stolen,
      stolenAlone: s.stolenAlone,
      visitor: s.visitors.length ? { ...s.visitors.at(-1)!, moves: s.visitors.at(-1)!.moves.map((m) => ({ ...m })) } : null,
      back: this.back,
    };
  }

  private feed(): FeedRow[] {
    const rows: FeedRow[] = [];
    const { steps } = this.session;
    for (let i = steps.length - 1; i >= 0; i--) {
      const step = steps[i];
      const last = rows.at(-1);
      if (speaks(step) || isVisitor(step.event)) {
        if (rows.length === ROWS) break;
        rows.push({ step, quiet: 0 });
      } else if (last?.quiet) rows[rows.length - 1] = { step, quiet: last.quiet + 1 };
      else if (rows.length === ROWS) break;
      else rows.push({ step, quiet: 1 });
    }
    return rows;
  }

  private emit() {
    this.snap = this.take();
    this.listeners.forEach((cb) => cb());
  }

  /** Todo lo que cambia la sesión pasa por aquí, uno a la vez: así un clic no se cuela a la mitad de un evento. */
  private run<T>(job: () => Promise<T> | T): Promise<T> {
    const next = this.queue.then(job);
    this.queue = next.catch(() => {});
    return next;
  }

  private async advance() {
    const step = await this.session.next();
    if (step && (speaks(step) || isVisitor(step.event))) this.focus = step;
    return step;
  }

  private schedule(ms: number) {
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.run(() => this.tick()), ms);
  }

  private async tick() {
    if (this.status !== "playing") return;
    const pace = PACE[this.speed];
    let wait = TICK;
    for (let i = 0; i < pace.batch; i++) {
      const step = await this.advance();
      if (!step) break;
      if (isCase(step)) wait = pace.case;
      else if (isVisitor(step.event)) wait = pace.visitor;
      else if (speaks(step)) wait = pace.signal;
      else continue;
      break;
    }
    if (this.session.done) await this.finish();
    // Pudo pausarse mientras se esperaba al agente.
    else if (this.snap.status === "playing") this.schedule(wait);
    this.emit();
  }

  private async finish() {
    this.status = "ended";
    if (this.source !== "week2" || this.back) return;
    const ds = this.weekTwo();
    const forgot = new LiveSession({ events: ds.events, attacks: ds.attacks, labeled: true, week: 2 });
    while (!forgot.done) await forgot.next();
    const view = (s: LiveSession) => returnOutcome({ ...ds, events: s.events }, { prevented: new Set(s.prevented) });
    this.back = { knew: view(this.session), forgot: view(forgot) };
  }

  private weekTwo() {
    const ds = weekTwo(this.week1, 7);
    return { ...ds, events: ds.events.map((e) => ({ ...e, ts: new Date(Date.parse(e.ts) + WEEK).toISOString() })) };
  }

  play = () => {
    if (this.session.done || this.status === "playing") return;
    this.status = "playing";
    this.emit();
    this.schedule(0);
  };
  pause = () => {
    if (this.timer) clearTimeout(this.timer);
    if (this.status !== "playing") return;
    this.status = "paused";
    this.emit();
  };
  setSpeed = (s: Speed) => {
    this.speed = s;
    this.emit();
    if (this.status === "playing") this.schedule(0);
  };
  /** Avanza un solo evento. */
  stepOnce = () => {
    this.pause();
    return this.run(async () => {
      await this.advance();
      if (this.session.done) await this.finish();
      else this.status = "paused";
      this.emit();
    });
  };
  /** Salta hasta la siguiente alerta o bloqueo, y se detiene ahí. */
  nextCase = () => {
    this.pause();
    return this.run(async () => {
      const n = this.session.cases.length;
      while (!this.session.done && this.session.cases.length === n) await this.advance();
      if (this.session.done) await this.finish();
      else this.status = "paused";
      this.emit();
    });
  };

  /** Adelanta hasta una hora. Hacia atrás no: los agentes ya decidieron. */
  goTo = (ms: number) => {
    const playing = this.status === "playing";
    this.pause();
    return this.run(async () => {
      while (!this.session.done && Date.parse(this.session.events[this.session.pos].ts) < ms) await this.advance();
      if (this.session.done) await this.finish();
      else this.status = playing ? "playing" : "paused";
      this.emit();
      if (this.status === "playing") this.schedule(300);
    });
  };

  confirm = (seq: number) => this.run(() => (this.session.confirm(seq), this.emit()));
  release = (seq: number) => this.run(() => (this.session.release(seq), this.emit()));

  /** Lanza el ataque; si los clientes todavía no tienen historia, adelanta el reloj lo justo. Devuelve cuántos eventos adelantó, o null si no hay a quién atacar. */
  attack = (a: Attack): Promise<number | null> => {
    const playing = this.status === "playing";
    this.pause();
    return this.run(async () => {
      const from = this.session.pos;
      while (!this.session.canAttack(a) && !this.session.done) await this.advance();
      const ready = this.session.canAttack(a);
      if (ready) this.session.attack(a);
      this.status = ready ? "playing" : playing ? "paused" : this.status;
      if (!ready && this.session.done) await this.finish();
      this.emit();
      if (ready) this.schedule(400);
      return ready ? this.session.pos - from : null;
    });
  };

  private swap(source: Source, make: () => LiveSession) {
    this.pause();
    return this.run(() => {
      this.source = source;
      this.session = make();
      this.focus = null;
      this.back = null;
      this.status = "idle";
      this.emit();
    });
  }
  restart = () => this.swap("run", () => this.fresh());
  /** Pasa una semana: otros clientes, memoria limpia y solo lo que el analista confirmó. */
  weekLater = () => {
    const patterns = [...this.session.known];
    return this.swap("week2", () => {
      const ds = this.weekTwo();
      return new LiveSession({ events: ds.events, attacks: ds.attacks, labeled: true, week: 2, patterns });
    });
  };
  load = (events: AuthEvent[], labeled: boolean, homeCountry: string) => this.swap("file", () => new LiveSession({ events, labeled, homeCountry }));

  destroy = () => {
    if (this.timer) clearTimeout(this.timer);
    this.listeners.clear();
  };
}
