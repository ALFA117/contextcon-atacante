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
import { PLAN_IDS, PLANS } from "../try-plans";
import { ask, findEntity, lookup, mostRemembered } from "./ask";
import { QUIET_HOURS } from "./attack";
import { LiveSession, onHold, verdict, type VisitorMove } from "./session";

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
    expect(a.onHold).toBe(0);
  });

  it("lo que se detuvo porque la cuenta ya estaba congelada queda en pausa, sea del atacante o del dueño", async () => {
    const s = await end(open());
    const cut = s.steps.filter((x) => x.by !== null);
    const held = cut.filter((x) => onHold(s.events, x.by));
    expect(held.length).toBeGreaterThan(0);
    expect(held.length).toBeLessThan(cut.length);
    // Hay de los dos: el letrero no revela quién era.
    expect(new Set(held.map((x) => x.event.attackId === null))).toEqual(new Set([true, false]));
    expect(held.every((x) => s.isHeld(`user:${x.event.userId}`))).toBe(true);
    expect(cut.filter((x) => !onHold(s.events, x.by)).every((x) => s.isHeld(`ip:${x.event.ip}`))).toBe(true);
    const user = ask(s, `user:${held[0].event.userId}`);
    expect(user.onHold).toBeGreaterThan(0);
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
  // 340 es donde abre la consola; en 1300 no hay ninguna cuenta tranquila para la jugada de entrada.
  it.each([340, 500, 700, 900, 1100, 1260, 1300, 1500])("lanzado en el evento %i: con memoria ningún plan de ejemplo se lleva dinero; sin ella, sí", async (pos) => {
    for (const id of PLAN_IDS) {
      const start = await until(open(), (x) => x.pos >= pos);
      const v = start.attack(PLANS[id]);
      await end(start);
      const took = (side: "shared" | "alone") => v.moves.reduce((sum, m) => sum + (m[side] === "pass" || m[side] === "alert" ? m.amount : 0), 0);
      expect([id, took("shared")]).toEqual([id, 0]);
      if (id === "patient" && pos === 1300) expect(v.moves.findIndex((m) => m.alone === "block")).toBe(6);
      else expect([id, took("alone") > 0]).toEqual([id, true]);
    }
  });
  it("si la cuenta ya la había congelado la banda, no cuenta como que te vieron; si fue tu propio caso, sí", async () => {
    const s = await until(open(), (x) => x.pos >= 340);
    const v = s.attack({ ...PLANS.patient, origin: "mexico" });
    await end(s);
    const stop = v.moves.find((m) => m.shared === "block" || m.shared === "prevented")!;
    expect(stop).toMatchObject({ userId: "u033", shared: "prevented", hold: { shared: true }, unseen: true });
    const mine = await until(open(), (x) => x.pos >= 340);
    const caught = mine.attack(PLANS.phone);
    await end(mine);
    expect(caught.moves.some((m) => m.hold.shared)).toBe(true);
    expect(caught.moves.every((m) => !m.unseen)).toBe(true);
  });
  it("si la cuenta se congela en un evento del dueño por las pistas que dejó el ataque, sí te atraparon", async () => {
    for (const pos of [436, 440]) {
      const s = await until(open(), (x) => x.pos >= pos);
      const v = s.attack({ ...PLANS.phishing, waitMin: 60 });
      await end(s);
      const last = v.moves[3];
      expect(last).toMatchObject({ userId: "u004", shared: "prevented", hold: { shared: true }, unseen: false });
      const froze = s.cases.find((c) => c.event.userId === "u004")!;
      expect(froze.event.attackId).not.toBe(v.id); // lo congeló una acción del dueño
      expect(verdict(v)).toEqual({ kind: "caught", step: 3 });
    }
  });
  it("el resultado mira todas las jugadas: un bloqueo propio manda, y si hubo dinero no se esconde detrás de una cuenta congelada", () => {
    const move = (shared: VisitorMove["shared"], more: Partial<VisitorMove> = {}): VisitorMove => ({ eventId: "", type: "login_ok", userId: "u1", amount: 0, shared, alone: "pass", hold: { shared: false, alone: false }, unseen: false, foreign: false, ...more });
    const held = move("prevented", { userId: "u2", unseen: true });
    expect(verdict({ moves: [move("pass"), held, move("block")] })).toEqual({ kind: "caught", step: 2 });
    expect(verdict({ moves: [held, move("pass", { type: "payout", amount: 9000 })] })).toEqual({ kind: "free" });
    expect(verdict({ moves: [move("alert"), held] })).toEqual({ kind: "held", userId: "u2", warned: true });
    expect(verdict({ moves: [held] })).toEqual({ kind: "held", userId: "u2", warned: false });
    expect(verdict({ moves: [move("pass")] }).kind).toBe("empty");
    expect(verdict({ moves: [move("pass", { type: "login_fail" })] }).kind).toBe("outside");
  });
  it("desde el extranjero entra a una cuenta tranquila, si la hay, y las demás víctimas no cambian", async () => {
    const at = async (pos: number, origin: "abroad" | "mexico") => {
      const s = await until(open(), (x) => x.pos >= pos);
      const users = s.attack({ ...PLANS.patient, origin }).moves.map((m) => m.userId);
      const login = s.events.find((e) => e.attackId !== null && e.deviceId === "cel-visitante" && e.type === "login_ok")!;
      const ms = Date.parse(login.ts);
      const quiet = !s.events.some((e) => e !== login && e.type === "login_ok" && e.userId === login.userId && Date.parse(e.ts) <= ms && Date.parse(e.ts) > ms - QUIET_HOURS * 3600_000);
      return { users, quiet };
    };
    const [near, far] = [await at(340, "mexico"), await at(340, "abroad")];
    expect([near.quiet, far.quiet]).toEqual([false, true]);
    expect(far.users.slice(0, 6)).toEqual(near.users.slice(0, 6));
    expect(new Set(far.users).size).toBe(7);
    // Sin ninguna, se queda la que tocaba.
    const none = await at(1300, "abroad");
    expect(none).toEqual({ users: (await at(1300, "mexico")).users, quiet: false });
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
