import { describe, expect, it } from "vitest";
import { generateDataset } from "../data/generator";
import type { AttackTruth, AuthEvent, Dataset, EventType } from "../data/types";
import { LocalSharedMemory } from "./memory";
import { measure, type Metrics } from "./metrics";
import { runStream, type RunResult } from "./pipeline";
import type { Action, Decision } from "./types";

// Datasets mínimos armados a mano: cada caso fija una regla de las métricas que publica el README.
type Row = [userId: string, type: EventType, attackId: string | null];

function dataset(rows: Row[]): Dataset {
  const events: AuthEvent[] = rows.map(([userId, type, attackId], seq) => ({
    seq,
    id: `e${seq}`,
    ts: new Date(Date.UTC(2027, 0, 4, 12, seq)).toISOString(),
    userId,
    type,
    ip: "189.1.1.1",
    country: "MX",
    city: "CDMX",
    lat: 19.43,
    lon: -99.13,
    deviceId: "dev-a",
    amount: type === "payout" ? 1000 : undefined,
    attackId,
  }));
  const ids = [...new Set(events.flatMap((e) => (e.attackId ? [e.attackId] : [])))];
  const attacks: AttackTruth[] = ids.map((id) => {
    const mine = events.filter((e) => e.attackId === id);
    const payouts = mine.filter((e) => e.type === "payout");
    return { id, kind: "device_farm", description: "", victims: [], ips: [], devices: [], firstSeq: mine[0].seq, damageSeq: payouts[0]?.seq ?? null, stolenAmount: payouts.length * 1000 };
  });
  return { seed: 0, generatedAt: "", users: 0, events, attacks };
}

/** Corrida armada a mano: decisiones, qué bloqueo impidió cada evento y cuentas congeladas. */
/** `frozen`: cuentas congeladas; con una lista se toman como congeladas en el evento 0, con un objeto, en el evento indicado. */
function run(ds: Dataset, decisions: [seq: number, action: Action][], preventedBy: Record<number, number> = {}, frozen: string[] | Record<string, number> = []): RunResult {
  const decision = ([seq, action]: [number, Action]): Decision => {
    const e = ds.events[seq];
    return { seq, eventId: e.id, userId: e.userId, eventType: e.type, action, score: action === "BLOCK" ? 4 : action === "ALERT" ? 3 : 1, reasons: [], memoryHits: 0 };
  };
  const by = new Map(Object.entries(preventedBy).map(([k, v]) => [Number(k), v]));
  return {
    mode: "shared",
    label: "prueba",
    seed: 0,
    decisions: decisions.map(decision),
    signals: [],
    frozenAt: new Map(Array.isArray(frozen) ? frozen.map((u) => [u, 0]) : Object.entries(frozen)),
    prevented: new Set(by.keys()),
    preventedBy: by,
    memory: { writes: 0, reads: 0, hits: 0 },
    ms: 0,
  };
}

describe("métricas por ataque", () => {
  it("bloqueo en el mismo retiro: frenado a tiempo, 0 eventos y 0 pasos antes", () => {
    const ds = dataset([["v", "login_ok", "A"], ["x", "login_ok", null], ["v", "payout", "A"]]);
    const m = measure(ds, run(ds, [[2, "BLOCK"]], { 2: 2 }, ["v"]));
    expect(m.attacks[0]).toMatchObject({ blockedSeq: 2, blockedBeforeDamage: true, eventsAhead: 0, decisiveBlockSeq: 2, attackStepsAhead: 0, stolen: 0 });
    expect([m.caught, m.blockedInTime, m.stolen, m.attempted]).toEqual([1, 1, 0, 1000]);
  });

  it("bloqueo después del primer retiro: no llegó a tiempo y el retiro cuenta como robado", () => {
    const ds = dataset([["v", "login_ok", "A"], ["v", "payout", "A"], ["v", "payout", "A"]]);
    const m = measure(ds, run(ds, [[2, "BLOCK"]], { 2: 2 }, ["v"]));
    expect(m.attacks[0]).toMatchObject({ blockedSeq: 2, blockedBeforeDamage: false, eventsAhead: -1, decisiveBlockSeq: null, attackStepsAhead: null, stolen: 1000, attempted: 2000 });
    expect([m.caught, m.blockedInTime, m.stolen]).toEqual([1, 0, 1000]);
  });

  it("cuenta los pasos del propio atacante, no los eventos de otros clientes", () => {
    const ds = dataset([["v", "login_ok", "A"], ["x", "login_ok", null], ["y", "login_ok", null], ["v", "mfa_change", "A"], ["v", "payout", "A"]]);
    const m = measure(ds, run(ds, [[0, "BLOCK"]], { 0: 0, 3: 0, 4: 0 }, ["v"]));
    expect(m.attacks[0]).toMatchObject({ eventsAhead: 4, decisiveBlockSeq: 0, attackStepsAhead: 2 }); // #0 y #3; #1 y #2 son de otros
  });

  it("campaña lenta: un bloqueo la identifica y el retiro lo frena otro, que es el que cuenta para los pasos", () => {
    const ds = dataset([["a", "login_fail", "A"], ["b", "login_fail", "A"], ["x", "login_ok", null], ["v", "login_ok", "A"], ["v", "payout", "A"]]);
    const m = measure(ds, run(ds, [[1, "BLOCK"], [3, "BLOCK"]], { 1: 1, 3: 3, 4: 3 }, ["v"]));
    expect(m.attacks[0]).toMatchObject({ blockedSeq: 1, eventsAhead: 3, decisiveBlockSeq: 3, attackStepsAhead: 1, blockedBeforeDamage: true, stolen: 0 });
  });

  it("granja (como la semilla 660): un bloqueo previo en otra cuenta no evita el retiro de la siguiente", () => {
    const ds = dataset([["a", "login_ok", "A"], ["b", "login_ok", "A"], ["b", "payout", "A"]]);
    const m = measure(ds, run(ds, [[0, "BLOCK"]], { 0: 0 }, ["a"]));
    expect(m.attacks[0]).toMatchObject({ blockedSeq: 0, eventsAhead: 2, decisiveBlockSeq: null, attackStepsAhead: null, blockedBeforeDamage: false, stolen: 1000 });
    expect(m.blockedInTime).toBe(0);
  });

  it("un retiro que se evitó de suerte, por congelar a la víctima en un evento legítimo, no cuenta como frenado", () => {
    const ds = dataset([["v", "login_ok", "A"], ["v", "login_ok", null], ["v", "payout", "A"]]);
    const m = measure(ds, run(ds, [[1, "BLOCK"]], { 1: 1, 2: 1 }, ["v"]));
    expect(m.attacks[0]).toMatchObject({ detectedSeq: null, decisiveBlockSeq: 1, blockedBeforeDamage: false, stolen: 0 });
    expect([m.caught, m.blockedInTime, m.falseBlocks, m.legitUsersFrozen]).toEqual([0, 0, 1, 0]); // la víctima no cuenta como cliente honesto
  });
});

describe("costo de compartir", () => {
  it("el dueño de una cuenta a la que el atacante solo le falló la contraseña sigue siendo un cliente honesto", () => {
    const ds = dataset([["t", "login_fail", "A"], ["t", "login_ok", null], ["v", "login_ok", "A"], ["v", "payout", "A"]]);
    const m = measure(ds, run(ds, [[1, "BLOCK"]], { 1: 1 }, ["t"]));
    expect([m.falseBlocks, m.legitUsersFrozen]).toEqual([1, 1]);
  });

  it("congelar una cuenta por error antes de que llegue el atacante es congelar a un cliente honesto; después, ya no", () => {
    const ds = dataset([["v", "login_ok", null], ["v", "login_ok", "A"], ["v", "payout", "A"]]);
    expect(measure(ds, run(ds, [[0, "BLOCK"]], { 0: 0, 1: 0, 2: 0 }, { v: 0 })).legitUsersFrozen).toBe(1);
    expect(measure(ds, run(ds, [[2, "BLOCK"]], { 2: 2 }, { v: 2 })).legitUsersFrozen).toBe(0);
  });

  it("alertas y bloqueos falsos salen de decisiones sobre eventos legítimos; un cliente honesto congelado sí se cuenta", () => {
    const ds = dataset([["v", "login_ok", "A"], ["x", "payout", null], ["y", "login_ok", null], ["v", "payout", "A"]]);
    const m = measure(ds, run(ds, [[0, "ALERT"], [1, "ALERT"], [2, "BLOCK"]], { 2: 2 }, ["y"]));
    expect([m.falseAlerts, m.falseBlocks, m.legitUsersFrozen, m.decisions]).toEqual([1, 1, 1, 3]);
    expect(m.attacks[0]).toMatchObject({ detectedSeq: 0, blockedSeq: null, blockedBeforeDamage: false, stolen: 1000 });
  });
});

describe("ataque lento con un aparato propio (variante local; no es una corrida publicada)", () => {
  // En el generador, A5 vuelve con el aparato de la granja (A3), y es eso lo que lo frena. Con un aparato nunca visto,
  // el bloqueo de la subred no protege el dinero: el retiro sale, y A5 no debe contar como frenado a tiempo.
  const ownDevice = (ds: Dataset): Dataset => {
    const slow = ds.attacks.find((a) => a.kind === "low_and_slow")!;
    return { ...ds, events: ds.events.map((e) => (e.attackId === slow.id && e.deviceId === slow.devices[0] ? { ...e, deviceId: "dev-propio" } : e)) };
  };
  const a5 = (m: Metrics) => m.attacks.find((a) => a.kind === "low_and_slow")!;

  it.each([42, 7, 1337])("semilla %i: sale el retiro de 27,000 pesos y A5 no cuenta como frenado", async (seed) => {
    const ds = generateDataset({ seed });
    const variant = ownDevice(ds);
    expect(variant.events.filter((e, i) => e !== ds.events[i]).map((e) => e.type)).toEqual(["login_ok", "payout"]); // solo el acceso final y el retiro
    const orig = measure(ds, await runStream(ds, new LocalSharedMemory()));
    const own = measure(variant, await runStream(variant, new LocalSharedMemory()));
    expect(a5(orig)).toMatchObject({ blockedBeforeDamage: true, stolen: 0 });
    // El primer bloqueo (la subred, en un intento fallido) sigue en el mismo evento: detecta la campaña, pero no protegía el dinero.
    expect(a5(own)).toMatchObject({ detectedSeq: a5(orig).blockedSeq, blockedSeq: a5(orig).blockedSeq, decisiveBlockSeq: null, attackStepsAhead: null, blockedBeforeDamage: false, stolen: 27_000 });
    expect([own.caught, own.blockedInTime, own.stolen]).toEqual([orig.caught, orig.blockedInTime - 1, orig.stolen + 27_000]);
  });

  it("un ataque bloqueado que nunca intentó retirar cuenta como frenado; uno sin bloqueo, no", () => {
    const ds = dataset([["u1", "login_fail", "A"], ["u2", "login_fail", "B"]]);
    const m = measure(ds, run(ds, [[0, "BLOCK"], [1, "ALERT"]]));
    expect(m.attacks.map((a) => a.blockedBeforeDamage)).toEqual([true, false]);
    expect(m.blockedInTime).toBe(1);
  });
});
