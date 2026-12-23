// Import relativo: vitest no resuelve los alias de tsconfig y decision-data.test.ts carga este archivo.
import { score } from "../lib/agents/investigator";
import type { AgentName, Entity, Signal, SignalKind } from "@/lib/agents/types";
import type { AuthEvent } from "@/lib/data/types";
import type { Attack, Ev, PanelData, PanelDecision, PanelReason, PanelRun, Sig } from "./panel-data";

// Lo que el panel deduce de lo grabado, con las mismas reglas del flujo (pipeline.ts) y del Investigador (score):
// qué memorias había detrás de cada decisión, las decisiones ALLOW, qué bloqueo impidió cada evento y por qué uno no tuvo
// decisión. decision-data.test.ts lo compara con las corridas locales, que sí guardan sus ALLOW: da lo mismo.

const subnetOf = (ip: string) => ip.split(".").slice(0, 3).join(".");

/** Cuenta, IP, subred y aparato del evento, en el orden de agents/types.ts: las entidades con las que consulta el Investigador. */
const entitiesOf = (e: Ev): Entity[] => [`user:${e[2]}`, `ip:${e[6]}`, `subnet:${subnetOf(e[6])}`, `device:${e[7]}`];

/** Como memory.ts: un intento fallido ajeno no vuelve conocida a la cuenta, solo a la IP y la subred. */
const indexable = (s: Sig) => (s[1] === "foreign_fail" ? s[4].filter((x) => !x.startsWith("user:")) : s[4]);

const toSignal = (d: PanelData, s: Sig, i: number): Signal => ({ id: `${s[0]}-${s[1]}-${i}`, kind: s[1], severity: s[3], agent: s[2], seq: s[0], ts: d.events[s[0]][1], userId: d.events[s[0]][2], entities: s[4], text: "" });
const toEvent = (e: Ev): AuthEvent => ({ seq: e[0], id: `e${e[0]}`, ts: e[1], userId: e[2], type: e[3], city: e[4], country: e[5], ip: e[6], deviceId: e[7], amount: e[8], attackId: e[9], lat: 0, lon: 0 });

/** Señales anteriores al evento que tocan alguna de sus entidades: todo lo que la memoria podía devolverle. */
function before(d: PanelData, seq: number) {
  const mine = entitiesOf(d.events[seq]);
  return d.shared.signals.map((s, i) => [s, i] as const).filter(([s]) => s[0] < seq && s[4].some((x) => mine.includes(x)));
}

/** Consulta exacta de memory_search (src/lib/agents/memory.ts). */
export const memoryQuery = (e: Ev) => `Señales de fraude sobre ${entitiesOf(e).map((x) => x.replace(":", " ")).join(", ")}`;

const kindsOf = (d: PanelDecision) => [...new Set(d.reasons.map((r) => r.kind))].sort().join(",");

/** Consulta exacta a la guía (src/lib/agents/explainer.ts). Con las mismas señales se reutiliza: dice de qué decisión. */
export function guideQuery(data: PanelData, d: PanelDecision) {
  const kinds = kindsOf(d);
  const first = data.shared.decisions.find((x) => x.trace && kindsOf(x) === kinds);
  return { query: `Patrón de robo de cuenta con señales: ${kinds}`, reusedFrom: first && first.seq !== d.seq ? first.seq : null };
}

export interface Memory {
  seq: number;
  kind: SignalKind;
  agent: AgentName;
  entity: Entity; // la entidad del evento con la que coincidió
  counted: boolean; // sumó puntos: es la señal de una pista o sostiene un patrón (granja, campaña lenta)
}

/**
 * Señales recordadas por una alerta o un bloqueo, reconstruidas de las grabadas: la corrida guardó cuántas devolvió Meko
 * (memoryHits), no cuáles. Si la reconstrucción da más, se busca cuál faltó: las que sumaron seguro volvieron, y las de un
 * patrón también si el patrón contó tantas cuentas como la reconstrucción. Si sobra exactamente lo que falta, se nombra.
 */
export function recallOf(data: PanelData, d: PanelDecision) {
  const e = data.events[d.seq];
  const [user, ip, net, device] = entitiesOf(e);
  const farm = d.reasons.find((r) => r.kind === "device_farm");
  const slow = d.reasons.find((r) => r.kind === "slow_campaign");
  const fromReason = (s: Sig) => d.reasons.some((r) => r.fromSeq === s[0] && r.kind === s[1]);
  const backs = (s: Sig) => (!!farm && s[1] === "new_device" && s[4].includes(device)) || (!!slow && s[1] === "foreign_fail" && s[4].includes(net));
  const all = before(data, d.seq).map(([s]) => ({ sig: s, m: { seq: s[0], kind: s[1], agent: s[2], entity: [ip, device, user, net].find((x) => s[4].includes(x))!, counted: fromReason(s) || backs(s) } }));
  let missing: Memory[] = [];
  let unknown = false;
  const extra = all.length - d.memoryHits;
  if (extra > 0) {
    // El texto del patrón dice cuántas cuentas contó («… en 9 cuentas distintas»): lo escribe investigator.ts.
    const whole = (r: PanelReason | undefined, kind: SignalKind, entity: Entity) => {
      const said = Number(/(\d+) cuentas distintas/.exec(r?.detail ?? "")?.[1]);
      const sigs = data.shared.signals.filter((s) => s[0] <= d.seq && s[1] === kind && s[4].includes(entity));
      const users = new Set(sigs.map((s) => data.events[s[0]][2]));
      return users.size === said && sigs.length === users.size;
    };
    const farmWhole = whole(farm, "new_device", device);
    const slowWhole = whole(slow, "foreign_fail", net);
    const sure = ({ sig }: (typeof all)[number]) => fromReason(sig) || (backs(sig) && (sig[1] === "new_device" ? farmWhole : slowWhole));
    const unsure = all.filter((x) => !sure(x));
    if (unsure.length === extra) missing = unsure.map((x) => x.m);
    else unknown = true;
  }
  const gone = new Set(missing.map((m) => `${m.seq}-${m.kind}`));
  return {
    memories: all.map((x) => x.m).filter((m) => !gone.has(`${m.seq}-${m.kind}`)),
    missing,
    unknown,
    total: all.length,
    // Una señal que no sostiene ninguna pista ni patrón no cambia los puntos: que faltara no movió la decisión.
    missingAddedNothing: missing.every((m) => !m.counted),
  };
}

export interface AllowedView {
  seq: number;
  score: number;
  reasons: PanelReason[];
}

/**
 * Las decisiones ALLOW de la corrida con memoria. Las corridas locales las traen grabadas. La corrida en Meko (semilla 42)
 * se grabó antes: se rehacen con las mismas reglas solo las de eventos con señal propia, que seguro pasaron por el
 * Investigador y no llegaron a 3 puntos. Las que dependieron solo de la memoria no se pueden rehacer y quedan fuera.
 */
export function allowedOf(data: PanelData): { items: AllowedView[]; rebuilt: boolean; total: number } {
  const run = data.shared;
  const total = run.metrics.decisions - run.decisions.length;
  if (run.allowed) return { items: run.allowed.map(([seq, points, reasons]) => ({ seq, score: points, reasons })), rebuilt: false, total };
  const flagged = new Set(run.decisions.map((d) => d.seq));
  const seqs = [...new Set(run.signals.map((s) => s[0]))].filter((s) => !flagged.has(s)).sort((a, b) => a - b);
  const items = seqs.map((seq) => {
    const current = run.signals.map((s, i) => [s, i] as const).filter(([s]) => s[0] === seq).map(([s, i]) => toSignal(data, s, i));
    const recalled = before(data, seq).map(([s, i]) => toSignal(data, s, i));
    const r = score(current, recalled, toEvent(data.events[seq]));
    return { seq, score: r.score, reasons: r.reasons.map(({ kind, points, agent, fromSeq, detail }) => ({ kind, points, agent, fromSeq, detail })) };
  });
  return { items, rebuilt: true, total };
}

/** Qué bloqueo impidió un evento: el propio (self), la cuenta congelada o la IP o subred bloqueadas. */
export type Prevention = { by: number; via: "self" | "user" | "ip" | "subnet" };

/**
 * Lo que hace pipeline.ts con cada BLOCK: si el evento era un intento fallido bloquea la IP (y la subred si era una
 * campaña lenta); si no, congela la cuenta. Desde ahí, lo que llegue de esa cuenta u origen no ocurre. Igual que
 * pipeline.ts, salvo el bloqueo de subred por patrón conocido (semana 2), que no llega al panel porque PanelReason no
 * guarda la entidad; decision-data.test.ts falla si alguna corrida del panel trae un known_pattern.
 */
export function preventions(data: PanelData, run: PanelRun): Map<number, Prevention> {
  const blocks = new Map(run.decisions.filter((d) => d.action === "BLOCK").map((d) => [d.seq, d]));
  const frozen = new Map<string, number>();
  const sources = new Map<string, number>();
  const out = new Map<number, Prevention>();
  for (const e of data.events) {
    const net = subnetOf(e[6]);
    const user = frozen.get(e[2]);
    const ip = sources.get(e[6]);
    const sub = sources.get(net);
    if (user !== undefined) out.set(e[0], { by: user, via: "user" });
    else if (ip !== undefined) out.set(e[0], { by: ip, via: "ip" });
    else if (sub !== undefined) out.set(e[0], { by: sub, via: "subnet" });
    if (out.has(e[0])) continue;
    const d = blocks.get(e[0]);
    if (!d) continue;
    out.set(e[0], { by: e[0], via: "self" });
    if (e[3] !== "login_fail") frozen.set(e[2], e[0]);
    else {
      sources.set(e[6], e[0]);
      if (d.reasons.some((r) => r.kind === "slow_campaign")) sources.set(net, e[0]);
    }
  }
  return out;
}

export type Verdict = { kind: "prevented"; by: number; via: "user" | "ip" | "subnet" } | { kind: "memoryOnly" } | { kind: "none" };

/**
 * Por qué un evento no tiene alerta, bloqueo ni ALLOW a la vista. Impedido: una cuenta congelada o un origen bloqueado
 * antes. memoryOnly (solo en la corrida 42): un cambio o retiro sin señal propia con algo en la memoria; hubo consulta,
 * pero no quedó grabado qué devolvió. Si no, nadie emitió señal y no hubo decisión.
 */
export function verdictOf(data: PanelData, by: Map<number, Prevention>, seq: number): Verdict {
  const p = by.get(seq);
  if (p && p.via !== "self") return { kind: "prevented", by: p.by, via: p.via };
  const e = data.events[seq];
  if (!data.shared.allowed && e[3] !== "login_ok" && e[3] !== "login_fail") {
    const mine = entitiesOf(e);
    if (data.shared.signals.some((s) => s[0] < seq && indexable(s).some((x) => mine.includes(x)))) return { kind: "memoryOnly" };
  }
  return { kind: "none" };
}

/**
 * Cómo se frenó un ataque en una corrida: el primer bloqueo que lo tocó y el que impidió su primer retiro, con los pasos del
 * atacante (desde ese bloqueo, incluido, hasta el retiro) y el tiempo que faltaba. Como metrics.ts, solo cuenta si el
 * bloqueo que evitó el retiro es un evento del propio ataque; si no, devuelve null.
 */
export function attackStop(data: PanelData, run: PanelRun, by: Map<number, Prevention>, a: Attack) {
  const damage = a.damageSeq;
  if (damage === null) return null;
  const decisive = by.get(damage)?.by;
  if (decisive === undefined || data.events[decisive][9] !== a.id) return null;
  const first = run.decisions.find((d) => d.action === "BLOCK" && data.events[d.seq][9] === a.id)?.seq ?? decisive;
  const steps = data.events.filter((e) => e[9] === a.id && e[0] >= decisive && e[0] < damage).length;
  const ms = (seq: number) => Date.parse(data.events[damage][1]) - Date.parse(data.events[seq][1]);
  return { first, decisive, steps, firstMs: ms(first), decisiveMs: ms(decisive) };
}
