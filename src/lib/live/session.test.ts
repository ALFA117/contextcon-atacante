import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { IsolatedMemory, LocalSharedMemory } from "../agents/local-memory";
import { measure } from "../agents/metrics";
import { LocalPlaybook } from "../agents/patterns";
import { runStream } from "../agents/pipeline";
import { returnOutcome, weekTwo } from "../agents/week2";
import { parseEvents } from "../data/events-file";
import { generateDataset } from "../data/generator";
import type { Dataset } from "../data/types";
import { PLANS } from "../try-plans";
import { ask, findEntity, lookup, mostRemembered } from "./ask";
import { LiveSession } from "./session";

const ds = generateDataset({ seed: 42 });
const open = (d: Dataset = ds, extra = {}) => new LiveSession({ events: d.events, attacks: d.attacks, labeled: true, ...extra });
async function until(s: LiveSession, stop: (s: LiveSession) => boolean) {
  while (!s.done && !stop(s)) await s.next();
  return s;
}
const end = (s: LiveSession) => until(s, () => false);

describe("el centro de control decide igual que la corrida publicada", () => {
  it.each([42, 7, 1337])("semilla %i: evento por evento salen las mismas decisiones, señales y dinero", async (seed) => {
    const d = generateDataset({ seed });
    const s = await end(open(d));
    const shared = await runStream(d, new LocalSharedMemory());
    const alone = await runStream(d, new IsolatedMemory());
    expect(s.cases.map((c) => c.decision)).toEqual(shared.decisions.filter((x) => x.action !== "ALLOW"));
    expect(s.signals.map((x) => [x.seq, x.kind, x.entities])).toEqual(shared.signals.map((x) => [x.seq, x.kind, x.entities]));
    expect([...s.prevented]).toEqual([...shared.prevented]);
    expect([s.stolen, s.stolenAlone]).toEqual([measure(d, shared).stolen, measure(d, alone).stolen]);
  });
  it("semilla 42: $0 con memoria y $84,500 sin ella, como en el README", async () => {
    const s = await end(open());
    expect([s.stolen, s.stolenAlone, s.cases.length]).toEqual([0, 84_500, 12]);
    // La única alerta falsa de la corrida es el #1416.
    expect(s.cases.filter((c) => c.truth === false).map((c) => c.seq)).toEqual([1416]);
  });
});

describe("lo que decide el analista cambia lo que pasa después", () => {
  it("confirmar enseña el patrón, y la semana siguiente la banda se frena antes", async () => {
    const s = await end(open());
    for (const c of s.cases) if (c.truth) s.confirm(c.seq);
    expect(s.known.map((p) => p.kind)).toEqual(expect.arrayContaining(["device_farm", "slow_campaign"]));
    const two = weekTwo(ds, 7);
    const knows = await end(open(two, { week: 2, patterns: [...s.known] }));
    const forgot = await end(open(two, { week: 2 }));
    const out = (x: LiveSession) => returnOutcome(two, { prevented: new Set(x.prevented) });
    expect(out(knows).farmAccountsEntered).toBeLessThan(out(forgot).farmAccountsEntered);
    expect(out(knows).slowAttempts).toBeLessThan(out(forgot).slowAttempts);
    // Y es lo mismo que da el flujo completo con esos patrones.
    const full = await runStream(two, new LocalSharedMemory(), { playbook: new LocalPlaybook([...s.known]) });
    expect([...knows.prevented]).toEqual([...full.prevented]);
  });

  it("lo confirmado vale desde el siguiente evento de la misma semana", async () => {
    const s = await until(open(), (x) => x.cases.some((c) => c.decision.reasons.some((r) => r.kind === "device_farm")));
    const farm = s.cases.at(-1)!;
    expect(s.confirm(farm.seq).learned.map((p) => p.entity)).toEqual([`device:${farm.event.deviceId}`]);
    const before = s.cases.length;
    await until(s, (x) => x.cases.length > before && x.cases.at(-1)!.event.deviceId === farm.event.deviceId);
    expect(s.cases.at(-1)!.decision.reasons.some((r) => r.kind === "known_pattern")).toBe(true);
  });

  it("liberar quita el bloqueo, aparta sus señales y deja de sumar; volver a confirmar lo regresa todo", async () => {
    const s = await until(open(), (x) => x.cases.some((c) => c.event.type !== "login_fail" && c.decision.action === "BLOCK"));
    const c = s.cases.at(-1)!;
    expect(s.isHeld(`user:${c.event.userId}`)).toBe(true);
    const free = s.release(c.seq);
    expect(free.setAside).toBeGreaterThan(0);
    expect(s.isHeld(`user:${c.event.userId}`)).toBe(false);
    expect(await s.memory.recall([`user:${c.event.userId}`], s.pos)).toEqual([]);
    expect(ask(s, `user:${c.event.userId}`).signals.every((x) => x.aside)).toBe(true);
    s.confirm(c.seq);
    expect(s.isHeld(`user:${c.event.userId}`)).toBe(true);
    expect((await s.memory.recall([`user:${c.event.userId}`], s.pos)).length).toBeGreaterThan(0);
  });

  it("liberar la alerta falsa (#1416) no cambia lo robado", async () => {
    const s = await until(open(), (x) => x.cases.some((c) => c.seq === 1416));
    s.release(1416);
    await end(s);
    expect(s.stolen).toBe(0);
  });
});

describe("cambiar de opinión no deja cabos sueltos", () => {
  const farmCases = async () => {
    const s = await until(open(), (x) => x.cases.filter((c) => c.decision.reasons.some((r) => r.kind === "device_farm")).length >= 2);
    return { s, two: s.cases.filter((c) => c.decision.reasons.some((r) => r.kind === "device_farm")).slice(0, 2) };
  };
  it("dos casos del mismo aparato: liberar el que lo enseñó no borra lo que el otro demuestra", async () => {
    const { s, two: [a, b] } = await farmCases();
    s.confirm(a.seq);
    expect(s.confirm(b.seq).learned).toEqual([]);
    s.release(a.seq);
    expect(s.known.map((p) => p.entity)).toEqual([`device:${b.event.deviceId}`]);
    expect(s.cases.find((c) => c.seq === b.seq)!.learned).toHaveLength(1);
    expect(s.web.nodes.find((n) => n.id === `device:${b.event.deviceId}`)!.state).toBe("caught");
    s.release(b.seq);
    expect(s.known).toEqual([]);
    // Y sin ningún caso en pie, el aparato deja de estar señalado.
    expect(s.web.nodes.find((n) => n.id === `device:${b.event.deviceId}`)!.state).toBe("released");
  });
  it("dos casos de la misma cuenta: liberar uno no la descongela si el otro la sostiene", async () => {
    const s = await until(open(), (x) => x.cases.some((c) => c.event.type !== "login_fail" && c.decision.action === "BLOCK"));
    const first = s.cases.at(-1)!;
    const user = `user:${first.event.userId}`;
    s.release(first.seq);
    await until(s, (x) => x.cases.some((c) => c.seq !== first.seq && c.event.userId === first.event.userId));
    const second = s.cases.find((c) => c.seq !== first.seq && c.event.userId === first.event.userId);
    if (!second) throw new Error("La semilla ya no da dos casos de la misma cuenta.");
    s.confirm(second.seq);
    s.confirm(first.seq);
    expect(s.release(first.seq).heldBy).toBe(second.seq);
    expect(s.isHeld(user)).toBe(true);
    expect(s.release(second.seq).heldBy).toBeNull();
    expect(s.isHeld(user)).toBe(false);
  });
  it("cada caso sabe qué habría pasado sin memoria compartida", async () => {
    const s = await end(open());
    const alone = await runStream(ds, new IsolatedMemory());
    for (const c of s.cases) {
      const d = alone.decisions.find((x) => x.seq === c.seq);
      const by = alone.preventedBy.get(c.seq);
      expect(c.alone.outcome).toBe(by !== undefined && by !== c.seq ? "prevented" : d ? { ALLOW: "pass", ALERT: "alert", BLOCK: "block" }[d.action] : "pass");
      expect(c.alone.score).toBe(d?.score ?? 0);
    }
    expect(s.cases.filter((c) => c.alone.outcome === "pass").length).toBe(9);
  });
});

describe("lo que dice un caso ya decidido sigue siendo cierto después", () => {
  const file = () => {
    const f = parseEvents(JSON.parse(readFileSync("examples/eventos-ejemplo.json", "utf8")));
    return new LiveSession({ events: f.events, labeled: f.labeled });
  };
  const get = (s: LiveSession, seq: number) => s.cases.find((c) => c.seq === seq)!;

  it("si llega otro bloqueo de la cuenta liberada, el caso lo señala; y deja de hacerlo cuando ese también se libera", async () => {
    const s = await until(open(), (x) => x.cases.some((c) => c.event.userId === "u033"));
    const first = s.cases.at(-1)!.seq;
    expect(s.release(first).heldBy).toBeNull();
    await until(s, (x) => x.cases.at(-1)!.seq !== first && x.cases.at(-1)!.event.userId === "u033");
    const second = s.cases.at(-1)!.seq;
    expect(get(s, first).heldBy).toBe(second);
    s.release(second);
    expect([get(s, first).heldBy, get(s, second).heldBy, s.isHeld("user:u033")]).toEqual([null, null, false]);
  });

  it("una alerta sin revisar sabe si otro caso ya congeló la cuenta", async () => {
    const s = await end(file());
    const alert = s.cases.find((c) => c.decision.action === "ALERT" && s.isHeld(`user:${c.event.userId}`))!;
    expect(get(s, alert.heldBy!).decision.action).toBe("BLOCK");
    expect(get(s, alert.heldBy!).event.userId).toBe(alert.event.userId);
  });

  it("las señales de un fraude confirmado cuentan, aunque otro caso de la misma cuenta esté liberado, en cualquier orden", async () => {
    const pair = async () => {
      const s = await end(file());
      const user = s.cases.find((c) => c.decision.action === "ALERT")!.event.userId;
      return { s, user, seqs: s.cases.filter((c) => c.event.userId === user).map((c) => c.seq) };
    };
    const { s, user, seqs: [a, b] } = await pair();
    s.release(a);
    // Liberar el segundo también dice cuántas dejan de sumar: nunca «0 señales».
    expect(s.release(b).setAside).toBeGreaterThan(0);
    s.confirm(b);
    const proof = new Set(get(s, b).decision.reasons.map((r) => r.fromSeq));
    const kept = ask(s, `user:${user}`).signals.filter((x) => proof.has(x.seq));
    expect(kept.length).toBeGreaterThan(0);
    expect(kept.every((x) => !x.aside)).toBe(true);
    const other = await pair();
    other.s.confirm(b);
    other.s.release(a);
    expect([...other.s.memory.setAside.keys()].length).toBe([...s.memory.setAside.keys()].length);
  });

  it("una IP de una red bloqueada también está bloqueada, y se dice cuántos intentos se impidieron", async () => {
    const s = await end(open());
    const stopped = s.steps.find((x) => x.event.type === "login_fail" && x.by !== null && !x.signals.length)!.event.ip;
    const a = ask(s, `ip:${stopped}`);
    expect(a.held).toBe(true);
    expect(a.stopped).toBeGreaterThan(0);
  });

  it("dos letras bastan para ofrecer lo que empieza igual", async () => {
    const s = await until(open(), (x) => x.pos >= 340);
    expect(lookup(s, "u0").starts.length).toBeGreaterThan(5);
    expect(lookup(s, "45").starts).toContain("subnet:45.83.244");
  });
});

describe("el ataque del visitante", () => {
  it("con historia suficiente entra entre los demás eventos, en orden y sin tocar lo que ya pasó", async () => {
    const s = await until(open(), (x) => x.canAttack(PLANS.phone));
    const past = s.steps.map((x) => x.event);
    const before = s.events.length;
    s.attack(PLANS.phone);
    expect(s.events).toHaveLength(before + PLANS.phone.moves.length);
    expect(s.events.slice(0, past.length)).toEqual(past);
    expect(s.events.map((e) => e.seq)).toEqual(s.events.map((_, i) => i));
    expect(s.events.map((e) => e.ts)).toEqual([...s.events.map((e) => e.ts)].sort());
    await end(s);
    const [v] = s.visitors;
    expect(v.moves.every((m) => m.shared && m.alone)).toBe(true);
    // El mismo celular en varias cuentas con 3 horas de espera: solo la memoria compartida lo relaciona.
    expect(v.moves.some((m) => m.shared === "block")).toBe(true);
    expect(v.moves.filter((m) => m.type === "payout").every((m) => m.shared === "prevented" || m.shared === "block")).toBe(true);
    expect(v.moves.filter((m) => m.type === "payout").some((m) => m.alone === "pass" || m.alone === "alert")).toBe(true);
  });
  it("al empezar no hay historia: no deja atacar y no se rompe", () => {
    const s = open();
    expect(s.canAttack(PLANS.phone)).toBe(false);
    expect(() => s.attack(PLANS.phone)).toThrow();
  });
  it("también después del último evento, y dos veces seguidas con clientes distintos", async () => {
    const s = await end(open());
    s.attack(PLANS.phishing);
    await end(s);
    s.attack(PLANS.phishing);
    await end(s);
    const [a, b] = s.visitors;
    expect(a.moves[0].userId).not.toBe(b.moves[0].userId);
    expect([...a.moves, ...b.moves].every((m) => m.shared)).toBe(true);
  });
});

describe("preguntarle a la memoria", () => {
  it("encuentra el dato solo o dentro de una frase, y no inventa", async () => {
    const s = await end(open());
    const farm = ds.attacks.find((a) => a.kind === "device_farm")!.devices[0];
    expect(findEntity(s, farm)).toBe(`device:${farm}`);
    expect(findEntity(s, `¿Qué saben de ${farm.toUpperCase()}?`)).toBe(`device:${farm}`);
    expect(findEntity(s, "u034")).toBe("user:u034");
    expect(findEntity(s, "la cuenta u034, por favor.")).toBe("user:u034");
    expect(findEntity(s, "hola")).toBeNull();
    expect(findEntity(s, "")).toBeNull();
    // Con varios que empiezan igual no adivina: los ofrece todos.
    expect(findEntity(s, "u03")).toBeNull();
    expect(lookup(s, "u03").starts).toHaveLength(10);
    const a = ask(s, `device:${farm}`);
    expect(a.users.length).toBeGreaterThanOrEqual(3);
    expect(a.cases.length).toBeGreaterThan(0);
    expect(mostRemembered(s, 5)).toContain(`device:${farm}`);
    expect(findEntity(s, `${ds.attacks.find((x) => x.kind === "low_and_slow")!.ips[0].split(".").slice(0, 3).join(".")}.*`)).toMatch(/^subnet:/);
  });
  it("antes de empezar no hay nada que recordar", () => {
    const s = open();
    expect(findEntity(s, "u034")).toBeNull();
    expect(mostRemembered(s, 5)).toEqual([]);
  });
});

describe("el telar", () => {
  it("cada punto conserva su lugar y no hay dos en el mismo", async () => {
    const s = open();
    const first = new Map<string, string>();
    while (!s.done) {
      await s.next();
      for (const n of s.web.nodes) {
        const where = `${n.kind} ${n.y}`;
        expect(first.get(n.id) ?? where).toBe(where);
        first.set(n.id, where);
      }
    }
    const places = s.web.nodes.map((n) => `${n.kind} ${n.y}`);
    expect(new Set(places).size).toBe(places.length);
    expect(s.web.hidden).toBe(0);
    const farm = s.web.nodes.find((n) => n.id === `device:${ds.attacks.find((a) => a.kind === "device_farm")!.devices[0]}`)!;
    expect(farm.state).toBe("caught");
    expect(s.web.edges.filter((e) => e.hub === farm.id && e.lit).length).toBeGreaterThanOrEqual(3);
  });
});

describe("archivo propio", () => {
  it.each(["examples/eventos-ejemplo.json", "examples/familia-tableta.json"])("%s corre de principio a fin", async (f) => {
    const file = parseEvents(JSON.parse(readFileSync(f, "utf8")));
    const s = await end(new LiveSession({ events: file.events, labeled: file.labeled }));
    const run = await runStream({ seed: 0, generatedAt: "", users: 0, events: file.events, attacks: [] }, new LocalSharedMemory());
    expect(s.cases.map((c) => c.decision)).toEqual(run.decisions.filter((d) => d.action !== "ALLOW"));
  });
});
