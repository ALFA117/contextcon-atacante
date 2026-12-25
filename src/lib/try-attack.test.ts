import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { IsolatedMemory, LocalSharedMemory } from "./agents/local-memory";
import type { Metrics } from "./agents/metrics";
import { runStream } from "./agents/pipeline";
import type { Decision } from "./agents/types";
import { attackEvents, HISTORY_DAYS, TRY_ATTACK_ID, tryAttack, tryWaits, type SideResult } from "./try-attack";
import { headlineOf } from "./try-headline";
import { TRY } from "./try-i18n";
import { addMove, canAdd, CUSTOMERS, MAX_MOVES, PLAN_IDS, PLANS, removeMove, sequence, WAITS, type Attack, type Move, type MoveKind } from "./try-plans";

const HISTORY = HISTORY_DAYS * CUSTOMERS.length;
const stolen = async (a: Attack) => (await tryWaits(a)).map((r) => [r.alone.stolen, r.shared.stolen]);
const why = (s: SideResult) => s.block?.reasons.map((r) => [r.kind, r.points, r.move + 1]);

describe("«Intenta robar»: los tres planes", () => {
  it("el paciente: solos nadie lo frena; con memoria, en su quinta contraseña", async () => {
    const { alone, shared } = await tryAttack(PLANS.patient);
    expect([alone.stolen, alone.attempted, alone.block, alone.closest?.score]).toEqual([14_000, 14_000, null, 2]);
    expect(shared.stolen).toBe(0);
    expect(shared.steps).toEqual(["allow", "allow", "allow", "allow", "block", "prevented", "prevented", "prevented"]);
    expect(why(shared)).toEqual([["slow_campaign", 3, 1], ["foreign_fail", 1, 5]]);
  });

  it("un solo celular: solos roba dos veces; con memoria se frena en la tercera cuenta", async () => {
    const { alone, shared } = await tryAttack(PLANS.phone);
    expect([alone.stolen, alone.block]).toEqual([19_500, null]);
    expect([shared.stolen, shared.block?.move]).toEqual([0, 2]);
    expect(why(shared)).toEqual([["device_farm", 3, 1], ["new_device", 1, 3]]);
  });

  it("el phishing: solos solo alertan; con memoria se frena antes del retiro", async () => {
    const { alone, shared } = await tryAttack(PLANS.phishing);
    expect([alone.stolen, alone.block, alone.steps]).toEqual([9_000, null, ["allow", "allow", "alert", "allow"]]);
    expect([shared.stolen, shared.block?.move]).toEqual([0, 2]);
    // El celular nuevo lo vio otro agente, dos jugadas antes: es el punto que falta sin memoria.
    expect(why(shared)).toEqual([["change_burst", 2, 3], ["new_device", 1, 1], ["account_change", 1, 3]]);
  });
});

describe("«Intenta robar»: la espera", () => {
  it("rápido, los agentes solos frenan al paciente y al del celular; despacio, solo la memoria", async () => {
    expect(await stolen(PLANS.patient)).toEqual([[0, 0], [14_000, 0], [14_000, 0], [14_000, 0]]);
    // A 1 h, tres cuentas todavía caben en la ventana de 2 horas; la cuarta ya no.
    expect(await stolen(PLANS.phone)).toEqual([[0, 0], [7_500, 0], [19_500, 0], [19_500, 0]]);
  });

  it("un robo que no junta puntos se cuenta como robo también con memoria", async () => {
    const { alone, shared } = await tryAttack({ moves: sequence("login", "payout"), waitMin: 60, origin: "mexico" });
    expect([alone.stolen, shared.stolen]).toEqual([9_000, 9_000]);
    expect(shared.block).toBeNull();
    expect(shared.closest?.reasons.map((r) => r.kind)).toEqual(["new_device"]);
  });
});

describe("«Intenta robar»: el titular", () => {
  const headline = async (attack: Attack) => headlineOf(attack.moves, await tryAttack(attack));

  it.each<[string, MoveKind[], number, Attack["origin"]]>([
    ["empty", [], 2, "mexico"],
    ["noLogin", ["guess", "guess"], 2, "abroad"],
    ["noPayout", ["login"], 2, "mexico"],
    // Ya los frenaron en la quinta contraseña, aunque no haya entrado a ninguna cuenta.
    ["both", ["guess", "guess", "guess", "guess", "guess"], 2, "abroad"],
    ["memory", ["guess", "guess", "guess", "guess", "guess"], 180, "abroad"],
    ["won", ["login", "payout"], 2, "abroad"],
    ["late", ["login", "payout", "login", "payout", "login", "payout"], 180, "mexico"],
  ])("%s", async (expected, kinds, waitMin, origin) => {
    expect(await headline({ moves: sequence(...kinds), waitMin, origin })).toBe(expected);
  });

  it("si el bloqueo fue antes del robo y en otra cuenta, no dice que llegó tarde", async () => {
    const attack: Attack = { moves: sequence("login", "email", "password", "login", "payout"), waitMin: 2, origin: "mexico" };
    const { shared } = await tryAttack(attack);
    expect([shared.block?.move, shared.steps, shared.stolen]).toEqual([2, ["allow", "allow", "block", "allow", "allow"], 6_500]);
    expect(await headline(attack)).toBe("other");
  });
});

describe("«Intenta robar»: el simulador", () => {
  it("el mismo ataque da siempre los mismos eventos y el mismo resultado", async () => {
    for (const id of PLAN_IDS) {
      expect(attackEvents(PLANS[id])).toEqual(attackEvents(PLANS[id]));
      expect(await tryAttack(PLANS[id])).toEqual(await tryAttack(PLANS[id]));
    }
  });

  it("la historia de los clientes no levanta señales, y cada celular queda aprendido", async () => {
    const events = attackEvents({ moves: [], waitMin: 2, origin: "mexico" });
    expect(events).toHaveLength(HISTORY);
    expect(HISTORY_DAYS).toBeGreaterThan(6);
    const run = await runStream({ seed: 0, generatedAt: events[0].ts, users: CUSTOMERS.length, events, attacks: [] }, new LocalSharedMemory());
    expect([run.signals, run.decisions]).toEqual([[], []]);
    expect((await tryAttack({ moves: [], waitMin: 2, origin: "mexico" })).shared).toEqual({ steps: [], stolen: 0, attempted: 0, block: null, closest: null });
  });

  it("los eventos van numerados y en orden, también con el ataque más largo y cada espera", () => {
    for (const waitMin of WAITS) {
      const events = attackEvents({ moves: sequence(...Array<MoveKind>(MAX_MOVES).fill("login")), waitMin, origin: "abroad" });
      expect(events.map((e) => e.seq)).toEqual(events.map((_, i) => i));
      expect(events.every((e, i) => i === 0 || events[i - 1].ts <= e.ts)).toBe(true);
      expect(new Set(events.filter((e) => e.attackId).map((e) => e.userId)).size).toBe(MAX_MOVES);
    }
  });

  // El comando de verdad, como lo correría alguien con esos eventos en un archivo: sin llaves y en una carpeta temporal.
  it.each([["patient", 180], ["phone", 60], ["phishing", 2], ["phishing", 180]] as const)("%s con %i min da lo mismo que pnpm run:compare --events", async (id, waitMin) => {
    const attack = { ...PLANS[id], waitMin };
    const mine = await tryAttack(attack);
    const dir = mkdtempSync(join(tmpdir(), "intenta-"));
    try {
      writeFileSync(join(dir, "ataque.json"), JSON.stringify(attackEvents(attack)));
      execFileSync(resolve("node_modules/.bin/tsx"), [resolve("scripts/run.ts"), "--events", "ataque.json"], { cwd: dir, stdio: "pipe" });
      const out = JSON.parse(readFileSync(join(dir, "results/events-ataque-local.json"), "utf8")) as { isolated: Metrics; shared: Metrics; decisions: Decision[]; warnings: string[] };
      expect(out.warnings).toEqual([]);
      for (const [side, m] of [[mine.alone, out.isolated], [mine.shared, out.shared]] as const) {
        expect([side.stolen, side.attempted]).toEqual([m.stolen, m.attempted]);
        expect(m.attacks.map((a) => [a.id, a.blockedSeq])).toEqual([[TRY_ATTACK_ID, side.block && side.block.move + HISTORY]]);
      }
      const flagged = mine.shared.steps.flatMap((s, i) => (s === "alert" || s === "block" ? [[i + HISTORY, s.toUpperCase()]] : []));
      expect(out.decisions.map((d) => [d.seq, d.action])).toEqual(flagged);
      const first = out.decisions.find((d) => d.action === "BLOCK");
      expect(first && [first.score, first.reasons.map((r) => [r.kind, r.points, r.fromSeq - HISTORY]).sort()]).toEqual(mine.shared.block ? [mine.shared.block.score, mine.shared.block.reasons.map((r) => [r.kind, r.points, r.move]).sort()] : undefined);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 30_000);

  it("usa runStream con las dos memorias locales: mismas decisiones evento por evento", async () => {
    const events = attackEvents(PLANS.phone);
    const ds = { seed: 0, generatedAt: events[0].ts, users: CUSTOMERS.length, events, attacks: [] };
    const mine = await tryAttack(PLANS.phone);
    for (const [side, memory] of [[mine.alone, new IsolatedMemory()], [mine.shared, new LocalSharedMemory()]] as const) {
      const run = await runStream(ds, memory);
      const blocks = run.decisions.filter((d) => d.action === "BLOCK").map((d) => d.seq - HISTORY);
      expect(side.steps.flatMap((s, i) => (s === "block" ? [i] : []))).toEqual(blocks);
    }
  });
});

describe("«Intenta robar»: armar las jugadas", () => {
  it("cambiar datos o retirar pide haber entrado, y hay un máximo", () => {
    expect((["guess", "login", "email", "password", "payout"] as const).map((k) => canAdd([], k))).toEqual([true, true, false, false, false]);
    expect(canAdd(sequence("guess", "login"), "payout")).toBe(true);
    expect(canAdd(sequence(...Array<MoveKind>(MAX_MOVES).fill("guess")), "guess")).toBe(false);
  });

  const short = (moves: Move[]) => moves.map((m) => `${m.kind} ${CUSTOMERS[m.who].name}`);

  it("cada intento o entrada estrena cuenta; lo demás cae en la última a la que entró", () => {
    expect(sequence("guess", "login", "email", "guess", "payout", "login", "payout").map((m) => m.who)).toEqual([0, 1, 1, 2, 1, 3, 3]);
    expect(CUSTOMERS.length).toBeGreaterThanOrEqual(MAX_MOVES);
    expect(() => addMove([], "payout")).toThrow();
  });

  it("al quitar una entrada se va lo que se hizo en esa cuenta, y las demás jugadas conservan su cliente", () => {
    const moves = sequence("login", "payout", "login", "payout", "guess");
    expect(short(removeMove(moves, 0))).toEqual(["login Luis", "payout Luis", "guess Elena"]);
    expect(short(removeMove(moves, 2))).toEqual(["login Ana", "payout Ana", "guess Elena"]);
    expect(short(removeMove(moves, 1))).toEqual(["login Ana", "login Luis", "payout Luis", "guess Elena"]);
    expect(short(removeMove(moves, 4))).toEqual(short(moves.slice(0, 4)));
  });

  it("la cuenta que se quitó no reaparece en la siguiente jugada, salvo que ya no haya otra", () => {
    expect(short(addMove(removeMove(sequence("login", "login"), 0), "login"))).toEqual(["login Luis", "login Elena"]);
    const full = sequence(...Array<MoveKind>(MAX_MOVES).fill("login"));
    expect(short(addMove(removeMove(full, 3), "guess")).at(-1)).toBe("guess Omar");
  });

  it("cada espera tiene su nombre en los dos idiomas", () => {
    for (const t of Object.values(TRY)) expect(WAITS.every((w) => t.waits[w])).toBe(true);
  });
});
