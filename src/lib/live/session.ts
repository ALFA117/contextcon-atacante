import { IsolatedMemory } from "../agents/local-memory";
import { confirmPatterns, LocalPlaybook, type Pattern } from "../agents/patterns";
import { openStream, type StreamStep } from "../agents/pipeline";
import type { Action, AgentName, Decision, Signal } from "../agents/types";
import type { AttackTruth, AuthEvent } from "../data/types";
import type { Attack } from "../try-plans";
import { HISTORY_LOGINS, targetsOf, visitorEvents, VISITOR } from "./attack";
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
}
export interface VisitorAttack {
  id: string;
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
const lost = (o: Outcome) => o === "pass" || o === "alert";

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
    const alone = outcomeOf(await this.alone.step(e));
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
        }
    if (step.decision && step.decision.action !== "ALLOW")
      this.cases.push({ seq: e.seq, event: e, decision: step.decision, status: "open", learned: [], setAside: 0, truth: this.labeled ? e.attackId !== null : null });
    if (this.builder.add(step)) this.web = this.builder.snapshot();
    return step;
  }

  /** Cuentas con historia suficiente para que un aparato nuevo se note, sin congelar y que nadie del público haya atacado. Primero las limpias. */
  private targets() {
    const suspicious = new Set(this.signals.map((s) => s.userId));
    return [...this.logins]
      .filter(([u, l]) => l.n >= HISTORY_LOGINS && !this.shared.frozenAt.has(u) && !this.attacked.has(u))
      .sort(([a], [b]) => Number(suspicious.has(a)) - Number(suspicious.has(b)) || a.localeCompare(b))
      .map(([, l]) => l.last);
  }

  /** ¿Ya hay clientes a quienes atacar? Si no, hay que dejar pasar más eventos antes. */
  canAttack(a: Attack) {
    return this.targets().length >= targetsOf(a);
  }

  /** Mete el ataque entre los eventos que faltan. Lo que ya pasó no se toca; lo que falta se vuelve a numerar por hora. */
  attack(a: Attack): VisitorAttack {
    const victims = this.targets().slice(0, targetsOf(a));
    if (!a.moves.length || victims.length < targetsOf(a)) throw new Error("Todavía no hay cuentas con historia suficiente para este ataque.");
    victims.forEach((v) => this.attacked.add(v.userId));
    const id = `${VISITOR}-${this.visitors.length + 1}`;
    const now = Date.parse((this.steps.at(-1)?.event ?? this.events[0]).ts);
    const mine: AuthEvent[] = visitorEvents(a, id, now, victims).map((e, i) => ({ seq: 0, id: `${id}-${i}`, ...e }));
    const rest = [...this.events.slice(this.pos), ...mine].map((e) => ({ e, ms: Date.parse(e.ts) })).sort((x, y) => x.ms - y.ms);
    this.events = [...this.events.slice(0, this.pos), ...rest.map(({ e }, i) => ({ ...e, seq: this.pos + i }))];
    const attack: VisitorAttack = { id, moves: mine.map((e) => ({ eventId: e.id, type: e.type, userId: e.userId, amount: e.amount ?? 0, shared: null, alone: null })) };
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
    return { user: null, sources: [e.ip, ...(d.reasons.some((r) => r.kind === "slow_campaign" || r.kind === "known_pattern") ? [netOf(e.ip)] : [])] };
  }

  /** «Sí es fraude»: la cuenta o el origen quedan bloqueados y, si el caso deja un patrón, los agentes lo reconocen desde ya. */
  confirm(seq: number): Case {
    const c = this.find(seq);
    if (c.status === "confirmed") return c;
    for (const [id, by] of this.memory.setAside) if (by === seq) this.memory.setAside.delete(id);
    const { user, sources } = this.hold(c);
    if (user && !this.shared.frozenAt.has(user)) this.shared.frozenAt.set(user, seq);
    for (const s of sources) if (!this.shared.blockedSources.has(s)) this.shared.blockedSources.set(s, seq);
    // Las mismas reglas con las que se guardaron los patrones de la semana 1; aquí el bloqueo lo firma el analista.
    const found = confirmPatterns({ seed: 0, generatedAt: "", users: 0, attacks: [], events: this.events }, { decisions: [{ ...c.decision, action: "BLOCK" }] }, `semana ${this.week}`);
    const learned = found.filter((p) => !this.patterns.some((x) => x.entity === p.entity));
    this.patterns = [...this.patterns, ...learned];
    this.repaint(c, "caught");
    return this.swap(c, { status: "confirmed", learned, setAside: 0 });
  }

  /** «Es un cliente»: se quita el bloqueo, se olvida lo aprendido en este caso y sus señales dejan de sumar. Lo nuevo sí cuenta. */
  release(seq: number): Case {
    const c = this.find(seq);
    if (c.status === "released") return c;
    const { user, sources } = this.hold(c);
    if (user) this.shared.frozenAt.delete(user);
    for (const s of sources) this.shared.blockedSources.delete(s);
    this.patterns = this.patterns.filter((p) => !c.learned.includes(p));
    let setAside = 0;
    for (const s of this.signals) {
      const mine = user ? s.userId === user : s.entities.some((x) => sources.includes(x.slice(x.indexOf(":") + 1)));
      if (!mine || this.memory.setAside.has(s.id)) continue;
      this.memory.setAside.set(s.id, seq);
      setAside++;
    }
    this.repaint(c, "released");
    return this.swap(c, { status: "released", learned: [], setAside });
  }

  private repaint(c: Case, state: "caught" | "released") {
    const { user } = this.hold(c);
    if (user) {
      this.builder.set(`user:${user}`, state);
      if (state === "released") this.builder.dim(`user:${user}`);
    } else this.builder.set(`subnet:${netOf(c.event.ip)}`, state);
    this.web = this.builder.snapshot();
  }

  /** Estado de una cuenta, un aparato o una conexión para quien pregunta. */
  isHeld(entity: string): boolean {
    const id = entity.slice(entity.indexOf(":") + 1);
    return entity.startsWith("user:") ? this.shared.frozenAt.has(id) : this.shared.blockedSources.has(id);
  }

  agent(name: AgentName): { wrote: number; last: Signal | null } {
    const mine = this.signals.filter((s) => s.agent === name);
    return { wrote: mine.length, last: mine.at(-1) ?? null };
  }
}
