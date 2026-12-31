import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PLANS } from "../try-plans";
import { LiveStore } from "./store";

let store: LiveStore;
beforeEach(() => {
  vi.useFakeTimers();
  store = new LiveStore();
});
afterEach(() => {
  store.destroy();
  vi.useRealTimers();
});
const snap = () => store.getSnapshot();

describe("el reloj del centro de control", () => {
  it("espera a que alguien lo eche a andar, corre, se pausa y sigue donde iba", async () => {
    expect([snap().status, snap().pos]).toEqual(["idle", 0]);
    store.play();
    await vi.advanceTimersByTimeAsync(1000);
    expect(snap().status).toBe("playing");
    expect(snap().pos).toBeGreaterThan(20);
    store.pause();
    const { pos } = snap();
    await vi.advanceTimersByTimeAsync(5000);
    expect(snap()).toMatchObject({ status: "paused", pos });
    store.play();
    await vi.advanceTimersByTimeAsync(1000);
    expect(snap().pos).toBeGreaterThan(pos);
  });

  it("a velocidad normal los 3 días caben en menos de 2 minutos, y al final queda la misma cuenta que en el README", async () => {
    store.play();
    await vi.advanceTimersByTimeAsync(120_000);
    expect(snap()).toMatchObject({ status: "ended", pos: 1998, stolen: 0, stolenAlone: 84_500 });
    expect(snap().cases).toHaveLength(12);
  });

  it("«siguiente caso» se detiene justo en la alerta o el bloqueo", async () => {
    await store.nextCase();
    expect(snap().cases).toHaveLength(1);
    expect(snap().now?.event.seq).toBe(snap().cases[0].seq);
    expect(snap().status).toBe("paused");
  });

  it("dos clics seguidos no se pisan", async () => {
    await Promise.all([store.nextCase(), store.nextCase(), store.stepOnce()]);
    expect(snap().cases.length).toBeGreaterThanOrEqual(2);
    expect(snap().recent.map((s) => s.event.seq)).toEqual([...snap().recent.map((s) => s.event.seq)].sort((a, b) => b - a));
  });

  it("al atacar desde el principio adelanta el reloj hasta que hay clientes con historia", async () => {
    const r = await store.attack(PLANS.phone);
    expect("skipped" in r && r.skipped).toBeGreaterThan(0);
    expect(snap().status).toBe("playing");
    await vi.advanceTimersByTimeAsync(200_000);
    expect(snap().visitor?.moves.every((m) => m.shared && m.alone)).toBe(true);
  });

  it("una semana después: con lo confirmado la banda entra a menos cuentas; reiniciar borra todo", async () => {
    while (snap().status !== "ended") await store.nextCase();
    for (const c of snap().cases) if (c.truth) await store.confirm(c.seq);
    await store.weekLater();
    expect(snap()).toMatchObject({ status: "idle", source: "week2", pos: 0, signals: 0 });
    expect(snap().known.length).toBeGreaterThan(0);
    while (snap().status !== "ended") await store.nextCase();
    expect(snap().back!.knew.accounts).toBeLessThan(snap().back!.forgot.accounts);
    await store.restart();
    expect(snap()).toMatchObject({ status: "idle", source: "run", pos: 0 });
    expect(snap().known).toHaveLength(0);
  });

  it("abre ya empezada, con un caso, y solo una vez", async () => {
    await store.begin(false);
    expect(snap()).toMatchObject({ status: "paused", pos: 340 });
    expect(snap().cases).toHaveLength(1);
    await store.begin(true);
    expect(snap()).toMatchObject({ status: "paused", pos: 340 });
  });

  it("los retiros y cambios que no pasaron tienen su renglón, y la tabla cuenta todos los eventos", async () => {
    while (snap().status !== "ended") await store.nextCase();
    const { feed } = snap();
    expect(feed.filter((r) => !r.quiet && r.step.by !== null && r.step.event.type === "payout").length).toBeGreaterThan(3);
    // En el grupo se cuentan aparte los de una cuenta congelada y los de una IP o una red bloqueada.
    expect(feed.some((r) => r.held > 0)).toBe(true);
    expect(feed.every((r) => r.stopped + r.held <= r.quiet)).toBe(true);
  });

  it("si la persona libera a la banda, el resumen de la semana 2 no la da por frenada", async () => {
    while (snap().status !== "ended") await store.nextCase();
    for (const c of snap().cases) if (c.truth) await store.confirm(c.seq);
    await store.weekLater();
    while (snap().status !== "ended") {
      await store.nextCase();
      for (const c of snap().cases) if (c.status === "open" && c.event.type !== "login_fail") await store.release(c.seq);
    }
    const { knew } = snap().back!;
    expect(knew.stolen).toBeGreaterThan(0);
    expect(knew.accounts).toBeGreaterThan(0);
  });

  it("con un archivo propio, empezar de cero repite ese archivo; el ejemplo se pide aparte", async () => {
    const events = snap().events.slice(0, 60);
    await store.load(events, false, "MX");
    await store.nextCase();
    const { run } = snap();
    await store.restart();
    expect(snap()).toMatchObject({ source: "file", pos: 0, run: run + 1 });
    expect(snap().events).toHaveLength(60);
    await store.example();
    expect(snap()).toMatchObject({ source: "run", pos: 0 });
  });

  it("un ataque imposible lo dice sin mover el reloj", async () => {
    await store.load(snap().events.slice(0, 60), false, "MX");
    await store.stepOnce();
    expect(await store.attack(PLANS.phone)).toEqual({ need: 4, have: 0 });
    expect(snap()).toMatchObject({ status: "paused", pos: 1 });
  });

  it("«ver el resultado» lleva hasta la última jugada", async () => {
    await store.attack(PLANS.phone);
    await store.skipAttack();
    expect(snap().visitor!.moves.every((m) => m.shared && m.alone)).toBe(true);
  });

  it("sin liberar nada, la semana 2 no acusa a nadie de haber liberado, aunque se haya aprendido otro aparato", async () => {
    await store.nextCase();
    await store.attack(PLANS.phone);
    await store.skipAttack();
    while (snap().status !== "ended") await store.nextCase();
    for (const c of snap().cases) if (c.event.deviceId === "cel-visitante") await store.confirm(c.seq);
    expect(snap().known.length).toBeGreaterThan(0);
    await store.weekLater();
    while (snap().status !== "ended") await store.nextCase();
    const b = snap().back!;
    expect([b.learned, b.knew.accounts]).toEqual([false, b.forgot.accounts]);
  });

  it("adelantar hasta el final llega al último evento", async () => {
    await store.goTo(Infinity);
    expect(snap()).toMatchObject({ status: "ended", pos: 1998 });
  });

  it("liberar en la semana 2 un caso que no cambió nada no se cuenta como la causa", async () => {
    await store.weekLater();
    while (snap().status !== "ended") await store.nextCase();
    const farm = snap().cases.filter((c) => c.truth && c.decision.reasons.some((r) => r.kind === "device_farm"));
    await store.weekLater();
    while (snap().status !== "ended") {
      await store.nextCase();
      if (snap().cases[0]?.seq === farm[0].seq) await store.release(farm[0].seq);
    }
    expect(snap().cases.some((c) => c.status === "released")).toBe(true);
    expect(snap().back!.learned).toBe(false);
  });
});
