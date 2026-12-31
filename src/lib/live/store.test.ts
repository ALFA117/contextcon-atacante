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
    const skipped = await store.attack(PLANS.phone);
    expect(skipped).toBeGreaterThan(0);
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
    expect(snap().back!.knew.farmAccountsEntered).toBeLessThan(snap().back!.forgot.farmAccountsEntered);
    await store.restart();
    expect(snap()).toMatchObject({ status: "idle", source: "run", pos: 0 });
    expect(snap().known).toHaveLength(0);
  });
});
