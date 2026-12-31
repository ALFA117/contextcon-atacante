import { describe, expect, it } from "vitest";
import { runStream } from "../agents/pipeline";
import { LocalSharedMemory } from "../agents/local-memory";
import { generateDataset } from "./generator";

describe("generateDataset", () => {
  const ds = generateDataset({ seed: 42 });

  it("es determinista con la misma semilla", () => {
    expect(generateDataset({ seed: 42 })).toEqual(ds);
    expect(generateDataset({ seed: 7 }).events[0]).not.toEqual(ds.events[0]);
  });

  it("genera unos 2,000 eventos ordenados por tiempo", () => {
    expect(ds.events.length).toBeGreaterThanOrEqual(1900);
    expect(ds.events.length).toBeLessThanOrEqual(2100);
    for (let i = 1; i < ds.events.length; i++) {
      expect(ds.events[i].ts >= ds.events[i - 1].ts).toBe(true);
      expect(ds.events[i].seq).toBe(i);
    }
  });

  it("siembra los 5 ataques con daño y respuestas correctas", () => {
    expect(ds.attacks.map((a) => a.kind)).toEqual([
      "credential_stuffing",
      "impossible_travel",
      "device_farm",
      "full_ato",
      "low_and_slow",
    ]);
    for (const a of ds.attacks) {
      expect(a.firstSeq).toBeGreaterThanOrEqual(0);
      expect(a.damageSeq).not.toBeNull();
      expect(a.stolenAmount).toBeGreaterThan(0);
      expect(ds.events.filter((e) => e.attackId === a.id).length).toBeGreaterThan(0);
    }
  });

  it("el ataque lento reutiliza el dispositivo de la granja (solo se conecta con memoria)", () => {
    const farm = ds.attacks.find((a) => a.kind === "device_farm")!;
    const slow = ds.attacks.find((a) => a.kind === "low_and_slow")!;
    expect(slow.devices[0]).toBe(farm.devices[0]);
    expect(slow.firstSeq).toBeLessThan(farm.firstSeq);
  });

  it("los ataques son una minoría del tráfico", () => {
    const share = ds.events.filter((e) => e.attackId).length / ds.events.length;
    expect(share).toBeLessThan(0.05);
  });

  // Con un comparador válido, cualquier algoritmo estable ordena igual. Si algo del camino ordena «al azar», aquí cambia el resultado,
  // que fue lo que pasó en Firefox: otras víctimas y $85,500 en vez de $84,500.
  it("da lo mismo en un navegador que ordena con otro algoritmo", async () => {
    const run = async () => {
      const data = generateDataset({ seed: 42 });
      return { data, decisions: (await runStream(data, new LocalSharedMemory())).decisions };
    };
    const expected = await run();
    const native = Array.prototype.sort;
    let used = 0;
    Array.prototype.sort = function <T>(this: T[], cmp?: (a: T, b: T) => number) {
      if (!cmp) return native.call(this) as T[];
      used++;
      // Burbuja: estable, y pregunta en otro orden que Node.
      for (let n = this.length; n > 1; ) {
        let last = 0;
        for (let i = 1; i < n; i++) if (cmp(this[i - 1], this[i]) > 0) [this[i - 1], this[i], last] = [this[i], this[i - 1], i];
        n = last;
      }
      return this;
    };
    try {
      const other = await run();
      expect(used).toBeGreaterThan(0);
      expect(JSON.stringify(other)).toBe(JSON.stringify(expected));
    } finally {
      Array.prototype.sort = native;
    }
  });

  it("los datos publicados no cambian: víctimas y dinero de la semilla 42", () => {
    expect(ds.attacks.reduce((sum, a) => sum + a.stolenAmount, 0)).toMatchInlineSnapshot(`135000`);
    expect(ds.attacks.map((a) => a.victims.slice(0, 3).join())).toMatchInlineSnapshot(`
      [
        "u002",
        "u047",
        "u012,u049,u033",
        "u017",
        "u003",
      ]
    `);
  });
});
