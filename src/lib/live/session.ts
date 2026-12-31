import { IsolatedMemory } from "../agents/local-memory";
import { confirmPatterns, LocalPlaybook, type Pattern } from "../agents/patterns";
import { openStream, type StreamStep } from "../agents/pipeline";
import type { Action, AgentName, Decision, Signal } from "../agents/types";
import { HOME_COUNTRY } from "../agents/constants";
import type { AttackTruth, AuthEvent } from "../data/types";
import type { Attack, Origin } from "../try-plans";
import { HISTORY_LOGINS, moveAt, QUIET_HOURS, targetsOf, visitorEvents, VISITOR } from "./attack";
import { LiveMemory } from "./memory";
import { netOf, WebBuilder, type Web } from "./web";

// Una guardia del centro de control: los mismos agentes de la corrida publicada, alimentados evento por evento, más lo que
// decide el analista. En paralelo corre la versión sin memoria compartida con los mismos eventos, para poder comparar.
// Todo en el proceso: no llama a Meko ni a ningún servidor.

export type CaseStatus = "open" | "confirmed" | "released";
export interface Case {
  seq: number;
  event: AuthEvent;
  decision: Decision;
  status: CaseStatus;
  learned: Pattern[]; // lo que quedó guardado para la próxima vez
  setAside: number; // señales que dejaron de contar al liberar
  /** Si este caso no bloquea nada (alerta sin revisar o liberado): el caso que hoy sí tiene bloqueado lo mismo. */
  heldBy: number | null;
  /** Qué habría pasado con este mismo evento si los agentes no compartieran memoria. */
  alone: { outcome: Outcome; score: number };
  /** ¿Era del atacante? Null si los datos no traen la respuesta. Se enseña solo después de decidir. */
  truth: boolean | null;
}

export type Outcome = "pass" | "alert" | "block" | "prevented";
export interface VisitorMove {
  eventId: string;
  type: AuthEvent["type"];
  userId: string;
  amount: number;
  shared: Outcome | null; // null: todavía no llega
  alone: Outcome | null;
  /** La detuvo una cuenta que ya estaba congelada (ver onHold), en cada versión. */
  hold: { shared: boolean; alone: boolean };
  /** Con memoria, y la cuenta se congeló sin ninguna pista de quien ataca: que no pasara no quiere decir que lo vieran. */
  unseen: boolean;
  foreign: boolean; // sale de otro país que el de casa
}
export interface VisitorAttack {
  id: string;
  origin: Origin;
  moves: VisitorMove[];
}

export interface SessionInput {
  events: AuthEvent[];
  attacks?: AttackTruth[];
  labeled: boolean; // los eventos traen la respuesta correcta: se puede medir
  week?: number;
  patterns?: Pattern[]; // confirmados en semanas anteriores
  homeCountry?: string;
}

const ACTION: Record<Action, Outcome> = { ALLOW: "pass", ALERT: "alert", BLOCK: "block" };
const outcomeOf = (s: StreamStep): Outcome => (s.by !== null ? "prevented" : s.decision ? ACTION[s.decision.action] : "pass");
/**
 * ¿Lo detuvo la cuenta, que ya estaba congelada? Si no, fue una IP o una red bloqueada. Con la cuenta congelada tampoco pasa su
 * dueño: por eso se enseña distinto, sin decir quién era.
 */
export const onHold = (events: readonly AuthEvent[], by: number | null) => by !== null && events[by].type !== "login_fail";
const lost = (o: Outcome) => o === "pass" || o === "alert";

export type Verdict = { kind: "caught"; step: number } | { kind: "held"; userId: string; warned: boolean } | { kind: "free" | "empty" | "outside" };
/** Cómo le fue al ataque con memoria, viendo todas las jugadas y no solo la primera que se detuvo. */
export function verdict({ moves }: Pick<VisitorAttack, "moves">): Verdict {
  const stopped = (m: VisitorMove) => m.shared === "block" || m.shared === "prevented";
  const passed = (m: VisitorMove) => m.shared !== null && lost(m.shared);
  const step = moves.findIndex((m) => stopped(m) && !m.unseen);
  if (step >= 0) return { kind: "caught", step };
  if (moves.some((m) => m.amount > 0 && passed(m))) return { kind: "free" };
  const held = moves.find(stopped);
  if (held) return { kind: "held", userId: held.userId, warned: moves.some((m) => m.shared === "alert") };
  return { kind: moves.some((m) => m.type !== "login_fail" && passed(m)) ? "empty" : "outside" };
}

export class LiveSession {
  readonly memory = new LiveMemory();
  readonly week: number;
  readonly labeled: boolean;
  readonly attacks: AttackTruth[];
  readonly users: string[];
  readonly steps: StreamStep[] = [];
  readonly cases: Case[] = [];
  readonly visitors: VisitorAttack[] = [];
  stolen = 0;
  stolenAlone = 0;
  web: Web;

  private patterns: Pattern[];
  private confirmed: number[] = []; // casos confirmados, en el orden en que se decidieron
  private readonly freedAt = new Map<number, number>(); // caso liberado -> cuántas señales había escritas: lo de después sí cuenta
  private readonly shared;
  private readonly alone;
  private readonly builder: WebBuilder;
  private readonly logins = new Map<string, { n: number; last: AuthEvent }>();
  private readonly attacked = new Set<string>();

  constructor(private input: SessionInput) {
    this.week = input.week ?? 1;
    this.labeled = input.labeled;
    this.attacks = input.attacks ?? [];
    this.patterns = [...(input.patterns ?? [])];
    this.users = [...new Set(input.events.map((e) => e.userId))].sort();
    this.events = input.events;
    // El libro de patrones se consulta en vivo: lo que el analista confirma vale desde el siguiente evento.
    const match = (e: AuthEvent) => new LocalPlaybook(this.patterns).match(e);
    this.shared = openStream(this.memory, { homeCountry: input.homeCountry, playbook: { match, stats: () => ({ patterns: this.patterns.length, searches: 0, matches: 0 }) } });
    this.alone = openStream(new IsolatedMemory(), { homeCountry: input.homeCountry });
    this.builder = new WebBuilder(this.users);
    this.web = this.builder.snapshot();
  }

  events: AuthEvent[];
  get pos() {
    return this.steps.length;
  }
  get done() {
    return this.pos >= this.events.length;
  }
  get signals(): readonly Signal[] {
    return this.shared.signals;
  }
  /** Patrones que ya venían de semanas anteriores. */
  get remembered(): readonly Pattern[] {
    return this.input.patterns ?? [];
  }
  get known(): readonly Pattern[] {
    return this.patterns;
  }
  get prevented(): ReadonlySet<number> {
    return this.shared.prevented;
  }

  async next(): Promise<StreamStep | null> {
    const e = this.events[this.pos];
    if (!e) return null;
    const step = await this.shared.step(e);
    const solo = await this.alone.step(e);
    const alone = outcomeOf(solo);
    const mine = outcomeOf(step);
    this.steps.push(step);
    if (e.type === "login_ok" && mine !== "block" && mine !== "prevented") this.logins.set(e.userId, { n: (this.logins.get(e.userId)?.n ?? 0) + 1, last: e });
    if (e.type === "payout" && e.attackId !== null) {
      if (lost(mine)) this.stolen += e.amount ?? 0;
      if (lost(alone)) this.stolenAlone += e.amount ?? 0;
    }
    for (const v of this.visitors)
      for (const m of v.moves)
        if (m.eventId === e.id) {
          m.shared = mine;
          m.alone = alone;
          m.hold = { shared: onHold(this.events, step.by), alone: onHold(this.events, solo.by) };
          m.unseen = m.hold.shared && !this.ledBy(step.by!, v.id);
        }
    if (step.decision && step.decision.action !== "ALLOW")
      this.cases.push({ seq: e.seq, event: e, decision: step.decision, status: "open", learned: [], setAside: 0, heldBy: null, alone: { outcome: alone, score: solo.decision?.score ?? 0 }, truth: this.labeled ? e.attackId !== null : null });
    if (step.decision?.action === "BLOCK") this.settle();
    if (this.builder.add(step)) this.web = this.builder.snapshot();
    return step;
  }

  /**
   * ¿El bloqueo del evento `seq` se debe a este ataque? También si cayó en un evento del dueño: los agentes suman lo que el ataque
   * dejó antes en esa cuenta. Cada motivo suma una vez, con la señal de `fromSeq`: si esa es de otro, la del ataque no hizo falta.
   */
  private ledBy(seq: number, attackId: string) {
    const mine = (at: number) => this.events[at]?.attackId === attackId;
    return mine(seq) || !!this.cases.find((c) => c.seq === seq)?.decision.reasons.some((r) => mine(r.fromSeq));
  }

  /** Cuentas con historia suficiente para que un aparato nuevo se note, sin congelar y que nadie del público haya atacado. Primero las limpias. */
  private targets() {
    const suspicious = new Set(this.signals.map((s) => s.userId));
    return [...this.logins]
      .filter(([u, l]) => l.n >= HISTORY_LOGINS && !this.shared.frozenAt.has(u) && !this.attacked.has(u))
      .sort(([a], [b]) => Number(suspicious.has(a)) - Number(suspicious.has(b)) || a.localeCompare(b))
      .map(([, l]) => l.last);
  }

  /** Cuántas cuentas podrían llegar a tener historia con los eventos que faltan. Si no alcanzan, no vale la pena adelantar el reloj. */
  reachable(): number {
    const n = new Map([...this.logins].map(([u, l]) => [u, l.n]));
    for (const e of this.events.slice(this.pos)) if (e.type === "login_ok") n.set(e.userId, (n.get(e.userId) ?? 0) + 1);
    return [...n].filter(([u, x]) => x >= HISTORY_LOGINS && !this.shared.frozenAt.has(u) && !this.attacked.has(u)).length;
  }

  /** Lo que logró un ataque de la corrida: cuentas donde pasó algún acceso o retiro, y el dinero que salió. */
  reached(attackId: string): { accounts: number; stolen: number } {
    const passed = this.steps.filter((s) => s.event.attackId === attackId && (s.event.type === "login_ok" || s.event.type === "payout") && lost(outcomeOf(s)));
    return { accounts: new Set(passed.map((s) => s.event.userId)).size, stolen: passed.reduce((sum, s) => sum + (s.event.type === "payout" ? s.event.amount ?? 0 : 0), 0) };
  }

  /** ¿Ya hay clientes a quienes atacar? Si no, hay que dejar pasar más eventos antes. */
  canAttack(a: Attack) {
    return this.targets().length >= targetsOf(a);
  }

  /**
   * A quién le toca cada jugada. Desde el extranjero, el ladrón entra a una cuenta que lleve QUIET_HOURS horas sin accesos: con una
   * recién usada, el viaje imposible lo delata aun sin memoria. Si no hay ninguna, se queda la que tocaba.
   */
  private victims(a: Attack, now: number) {
    const all = this.targets();
    const size = targetsOf(a);
    const order = [...new Set(a.moves.map((m) => m.who))];
    const entered = new Set<number>();
    a.moves.forEach((m, i) => {
      if (a.origin !== "abroad" || m.kind !== "login") return;
      const at = moveAt(a, now, i);
      const used = new Set(this.events.filter((e) => e.type === "login_ok" && Date.parse(e.ts) <= at && Date.parse(e.ts) > at - QUIET_HOURS * 3600_000).map((e) => e.userId));
      const mine = order.indexOf(m.who);
      // Primero la que tocaba y luego las que el ataque no usa. Si solo queda una de otra jugada, se cambian el lugar.
      const places = all.map((_, j) => j);
      const quiet = [mine, ...places.slice(size), ...places.slice(0, size)].find((j) => !entered.has(j) && !used.has(all[j].userId));
      if (quiet !== undefined) [all[mine], all[quiet]] = [all[quiet], all[mine]];
      entered.add(mine);
    });
    return all.slice(0, size);
  }

  /** Mete el ataque entre los eventos que faltan. Lo que ya pasó no se toca; lo que falta se vuelve a numerar por hora. */
  attack(a: Attack): VisitorAttack {
    if (!a.moves.length || !this.canAttack(a)) throw new Error("Todavía no hay cuentas con historia suficiente para este ataque.");
    const now = Date.parse((this.steps.at(-1)?.event ?? this.events[0]).ts);
    const victims = this.victims(a, now);
    victims.forEach((v) => this.attacked.add(v.userId));
    const id = `${VISITOR}-${this.visitors.length + 1}`;
    const mine: AuthEvent[] = visitorEvents(a, id, now, victims).map((e, i) => ({ seq: 0, id: `${id}-${i}`, ...e }));
    const rest = [...this.events.slice(this.pos), ...mine].map((e) => ({ e, ms: Date.parse(e.ts) })).sort((x, y) => x.ms - y.ms);
    this.events = [...this.events.slice(0, this.pos), ...rest.map(({ e }, i) => ({ ...e, seq: this.pos + i }))];
    const attack: VisitorAttack = { id, origin: a.origin, moves: mine.map((e) => ({ eventId: e.id, type: e.type, userId: e.userId, amount: e.amount ?? 0, shared: null, alone: null, hold: { shared: false, alone: false }, unseen: false, foreign: e.country !== (this.input.homeCountry ?? HOME_COUNTRY) })) };
    this.visitors.push(attack);
    return attack;
  }

  private find(seq: number) {
    const c = this.cases.find((x) => x.seq === seq);
    if (!c) throw new Error(`No hay ningún caso en el evento #${seq}.`);
    return c;
  }
  private swap(c: Case, change: Partial<Case>) {
    const next = { ...c, ...change };
    this.cases[this.cases.indexOf(c)] = next;
    return next;
  }
  /** Lo que se bloquea en este caso: la cuenta, o el origen si era un intento fallido (ahí la cuenta es la víctima). */
  private hold({ event: e, decision: d }: Case) {
    if (e.type !== "login_fail") return { user: e.userId, sources: [] as string[] };
    const net = netOf(e.ip);
    return { user: null, sources: [e.ip, ...(d.reasons.some((r) => r.kind === "slow_campaign" || (r.kind === "known_pattern" && r.entity === `subnet:${net}`)) ? [net] : [])] };
  }
  /** Otro caso que sostiene el mismo bloqueo: uno confirmado, o uno sin revisar que el Investigador ya bloqueó. */
  private holder(what: string): Case | undefined {
    return this.cases.find((c) => {
      const { user, sources } = this.hold(c);
      return (c.status === "confirmed" || (c.status === "open" && c.decision.action === "BLOCK")) && (user === what || sources.includes(what));
    });
  }

  /** «Sí es fraude»: la cuenta o el origen quedan bloqueados y, si el caso deja un patrón, los agentes lo reconocen desde ya. */
  confirm(seq: number): Case {
    const c = this.find(seq);
    if (c.status === "confirmed") return c;
    const { user, sources } = this.hold(c);
    if (user && !this.shared.frozenAt.has(user)) this.shared.frozenAt.set(user, seq);
    for (const s of sources) if (!this.shared.blockedSources.has(s)) this.shared.blockedSources.set(s, seq);
    this.swap(c, { status: "confirmed" });
    this.confirmed.push(seq);
    this.freedAt.delete(seq);
    this.settle();
    this.relearn();
    this.builder.mark(c.decision, c.event.deviceId, netOf(c.event.ip));
    this.builder.set(user ? `user:${user}` : `subnet:${netOf(c.event.ip)}`, "caught");
    this.web = this.builder.snapshot();
    return this.find(seq);
  }

  /** «Es un cliente»: se quita el bloqueo (si ningún otro caso lo sostiene) y sus señales dejan de sumar. Lo nuevo sí cuenta. */
  release(seq: number): Case {
    const c = this.find(seq);
    if (c.status === "released") return c;
    const { user, sources } = this.hold(c);
    this.swap(c, { status: "released", learned: [] });
    this.freedAt.set(seq, this.signals.length);
    this.confirmed = this.confirmed.filter((x) => x !== seq);
    const unblock = (map: Map<string, number>, what: string) => {
      const other = this.holder(what);
      if (other) map.set(what, other.seq);
      else map.delete(what);
    };
    if (user) unblock(this.shared.frozenAt, user);
    for (const s of sources) unblock(this.shared.blockedSources, s);
    this.settle();
    this.relearn();
    if (user) {
      if (!this.isHeld(`user:${user}`)) this.builder.set(`user:${user}`, "released");
      this.builder.dim(`user:${user}`);
    }
    // El aparato y la red también dejan de estar señalados, si ya no les queda ningún caso en pie.
    for (const [id, touches] of [
      [`device:${c.event.deviceId}`, (x: AuthEvent) => x.deviceId === c.event.deviceId],
      [`subnet:${netOf(c.event.ip)}`, (x: AuthEvent) => netOf(x.ip) === netOf(c.event.ip)],
    ] as const)
      if (["caught", "alert"].includes(this.builder.state(id) ?? "") && !this.cases.some((x) => x.status !== "released" && touches(x.event))) this.builder.set(id, "released");
    this.web = this.builder.snapshot();
    return this.find(seq);
  }

  private signalsOf(c: Case, max = this.signals.length) {
    const { user, sources } = this.hold(c);
    return this.signals.slice(0, max).filter((s) => (user ? s.userId === user : s.entities.some((x) => sources.includes(x.slice(x.indexOf(":") + 1)))));
  }
  /**
   * Pone al día lo que depende de todas las decisiones a la vez: qué señales no cuentan y quién sostiene cada bloqueo. Se saca
   * completo cada vez, para que dé lo mismo en qué orden se decidió. Las señales en que se apoya un fraude confirmado sí cuentan.
   */
  private settle() {
    const { setAside } = this.memory;
    const proof = new Set(this.confirmed.map((seq) => this.find(seq)).flatMap((c) => {
      const from = new Set(c.decision.reasons.map((r) => r.fromSeq));
      return this.signalsOf(c).filter((s) => from.has(s.seq)).map((s) => s.id);
    }));
    setAside.clear();
    for (const c of [...this.cases]) {
      const mine = c.status === "released" ? this.signalsOf(c, this.freedAt.get(c.seq)).filter((s) => !proof.has(s.id)) : [];
      for (const s of mine) setAside.set(s.id, c.seq);
      const heldBy = this.heldBy(c);
      if (c.setAside !== mine.length || c.heldBy !== heldBy) this.swap(c, { setAside: mine.length, heldBy });
    }
  }
  private heldBy(c: Case): number | null {
    if (c.status === "confirmed" || (c.status === "open" && c.decision.action === "BLOCK")) return null;
    const { user } = this.hold(c);
    const { frozenAt, blockedSources } = this.shared;
    const by = user ? frozenAt.get(user) : blockedSources.get(c.event.ip) ?? blockedSources.get(netOf(c.event.ip));
    return by === undefined || by === c.seq ? null : by;
  }

  /**
   * Lo aprendido se saca otra vez de todos los casos confirmados: liberar uno no borra lo que otro todavía demuestra.
   * Son las mismas reglas con las que se guardaron los patrones de la semana 1; aquí el bloqueo lo firma el analista.
   */
  private relearn() {
    const all = [...this.remembered];
    for (const seq of this.confirmed) {
      const c = this.find(seq);
      const found = confirmPatterns({ seed: 0, generatedAt: "", users: 0, attacks: [], events: this.events }, { decisions: [{ ...c.decision, action: "BLOCK" }] }, `semana ${this.week}`);
      const learned = found.filter((p) => !all.some((x) => x.entity === p.entity));
      all.push(...learned);
      this.swap(c, { learned });
    }
    this.patterns = all;
  }

  /** Estado de una cuenta, un aparato o una conexión para quien pregunta. Una IP también lo está si se bloqueó su red. */
  isHeld(entity: string): boolean {
    const id = entity.slice(entity.indexOf(":") + 1);
    if (entity.startsWith("user:")) return this.shared.frozenAt.has(id);
    return this.shared.blockedSources.has(id) || (entity.startsWith("ip:") && this.shared.blockedSources.has(netOf(id)));
  }

  agent(name: AgentName): { wrote: number; last: Signal | null } {
    const mine = this.signals.filter((s) => s.agent === name);
    return { wrote: mine.length, last: mine.at(-1) ?? null };
  }
}
