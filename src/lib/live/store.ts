import type { AgentName, Signal } from "../agents/types";
import { weekTwo } from "../agents/week2";
import { generateDataset } from "../data/generator";
import type { AuthEvent } from "../data/types";
import type { StreamStep } from "../agents/pipeline";
import type { Pattern } from "../agents/patterns";
import type { Attack } from "../try-plans";
import { targetsOf, VISITOR } from "./attack";
import { LiveSession, onHold, type Case, type VisitorAttack } from "./session";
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
export interface Reached {
  accounts: number;
  stolen: number;
}
/** Si el ataque no se puede lanzar: cuántas cuentas con historia hacen falta y cuántas hay. */
export type Launch = { skipped: number } | { need: number; have: number };
/** Un evento que dejó algo, o varios seguidos sin novedad. */
export interface FeedRow {
  step: StreamStep; // el primero del grupo
  quiet: number; // cuántos seguidos sin novedad; 0: el evento habla por sí mismo
  stopped: number; // de esos seguidos, cuántos impidió una IP o una red bloqueada
  held: number; // y cuántos se quedaron en pausa porque la cuenta ya estaba congelada
}
export interface Snapshot {
  status: Status;
  speed: Speed;
  source: Source;
  run: number; // cambia cada vez que se empieza otra corrida: lo elegido en la anterior ya no vale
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
  remembered: readonly Pattern[]; // los que ya venían de la semana anterior
  signals: number;
  stolen: number;
  stolenAlone: number;
  visitor: VisitorAttack | null;
  back: { knew: Reached; forgot: Reached; learned: boolean } | null; // semana 2: qué logró la banda, con y sin lo aprendido, y si su aparato venía confirmado
}

const WATCHERS: AgentName[] = ["vigilante-login", "vigilante-dispositivos", "vigilante-comportamiento"];
const TICK = 50;
const ROWS = 60; // renglones de la tabla de eventos
const PACE = { normal: { batch: 4, signal: 700, visitor: 1100, case: 2200 }, fast: { batch: 24, signal: 60, visitor: 260, case: 500 } } satisfies Record<Speed, Record<string, number>>;
const OPENING = 340; // la consola abre aquí (lunes por la tarde): ya hay hilos y un caso, y el siguiente llega en segundos
const WEEK = 7 * 24 * 3600_000;

const isVisitor = (e: AuthEvent) => e.attackId?.startsWith(VISITOR) ?? false;
const CHANGES = new Set<AuthEvent["type"]>(["payout", "email_change", "password_change", "mfa_change"]);
/** Un retiro o un cambio que no pasó por un bloqueo anterior merece su renglón, sea del atacante o del dueño de la cuenta. */
const cut = (s: StreamStep) => s.by !== null && CHANGES.has(s.event.type);
const waiting = (s: LiveSession) => s.visitors.some((v) => v.moves.some((m) => m.shared === null));
const isCase = (s: StreamStep) => !!s.decision && s.decision.action !== "ALLOW";
const speaks = (s: StreamStep) => s.signals.length > 0 || isCase(s);

export class LiveStore {
  session: LiveSession;
  private source: Source = "run";
  private runs = 0;
  private file: { events: AuthEvent[]; labeled: boolean; homeCountry: string } | null = null;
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
      run: this.runs,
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
      remembered: s.remembered,
      signals: s.signals.length,
      stolen: s.stolen,
      stolenAlone: s.stolenAlone,
      visitor: s.visitors.length ? { ...s.visitors.at(-1)!, moves: s.visitors.at(-1)!.moves.map((m) => ({ ...m })) } : null,
      back: this.back,
    };
  }

  private feed(): FeedRow[] {
    const rows: FeedRow[] = [];
    const { steps, events } = this.session;
    for (let i = steps.length - 1; i >= 0; i--) {
      const step = steps[i];
      const last = rows.at(-1);
      const held = Number(onHold(events, step.by));
      const stopped = Number(step.by !== null) - held;
      if (speaks(step) || isVisitor(step.event) || cut(step)) {
        if (rows.length === ROWS) break;
        rows.push({ step, quiet: 0, stopped: 0, held: 0 });
      } else if (last?.quiet) rows[rows.length - 1] = { step, quiet: last.quiet + 1, stopped: last.stopped + stopped, held: last.held + held };
      else if (rows.length === ROWS) break;
      else rows.push({ step, quiet: 1, stopped, held });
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
    // Con un ataque del visitante en camino, lo de los demás pasa rápido: solo sus jugadas se detienen.
    const pace = waiting(this.session) ? { ...PACE.fast, visitor: PACE[this.speed].visitor } : PACE[this.speed];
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
    const farm = ds.attacks.find((a) => a.kind === "device_farm")!.id;
    const phone = `device:${ds.events.find((e) => e.attackId === farm)!.deviceId}`;
    this.back = { knew: this.session.reached(farm), forgot: forgot.reached(farm), learned: this.session.remembered.some((p) => p.entity === phone) };
  }

  private weekTwo() {
    const ds = weekTwo(this.week1, 7);
    return { ...ds, events: ds.events.map((e) => ({ ...e, ts: new Date(Date.parse(e.ts) + WEEK).toISOString() })) };
  }

  /** Abre una semana ya empezada, para que lo primero que se vea sea trabajo y no una pantalla vacía. */
  begin = (play: boolean) =>
    this.run(async () => {
      if (this.source === "file" || this.status !== "idle" || this.session.pos) return;
      while (this.session.pos < OPENING) await this.advance();
      this.status = "paused";
      this.emit();
      if (play) this.play();
    });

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

  /** Lanza el ataque; si los clientes todavía no tienen historia, adelanta el reloj lo justo. Si no van a alcanzar, no mueve nada. */
  attack = (a: Attack): Promise<Launch> => {
    const playing = this.status === "playing";
    const need = targetsOf(a);
    this.pause();
    return this.run(async () => {
      const from = this.session.pos;
      const have = this.session.reachable();
      const possible = have >= need;
      while (possible && !this.session.canAttack(a) && !this.session.done) await this.advance();
      const ready = this.session.canAttack(a);
      if (ready) this.session.attack(a);
      if (ready || (playing && !this.session.done)) this.status = "playing";
      if (!ready && possible && this.session.done) await this.finish();
      this.emit();
      if (this.status === "playing") this.schedule(400);
      return ready ? { skipped: this.session.pos - from } : { need, have: Math.min(have, need - 1) };
    });
  };
  /** Adelanta hasta la última jugada del visitante. */
  skipAttack = () => {
    const playing = this.status === "playing";
    this.pause();
    return this.run(async () => {
      while (!this.session.done && waiting(this.session)) await this.advance();
      if (this.session.done) await this.finish();
      else if (playing) this.status = "playing";
      this.emit();
      if (this.status === "playing") this.schedule(1500);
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
      this.runs++;
      this.emit();
    });
  }
  private reopen = () => this.swap("file", () => new LiveSession({ ...this.file! }));
  /** Desde el primer evento: el archivo de la persona si es lo que está viendo; si no, la semana 1. */
  restart = () => (this.source === "file" ? this.reopen() : this.example());
  /** La corrida de ejemplo, desde el principio. */
  example = () => this.swap("run", () => this.fresh());
  /** Pasa una semana: otros clientes, memoria limpia y solo lo que el analista confirmó. */
  weekLater = () => {
    const patterns = [...this.session.known];
    return this.swap("week2", () => {
      const ds = this.weekTwo();
      return new LiveSession({ events: ds.events, attacks: ds.attacks, labeled: true, week: 2, patterns });
    });
  };
  load = (events: AuthEvent[], labeled: boolean, homeCountry: string) => {
    this.file = { events, labeled, homeCountry };
    return this.reopen();
  };

  destroy = () => {
    if (this.timer) clearTimeout(this.timer);
    this.listeners.clear();
  };
}
