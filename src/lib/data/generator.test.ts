import { describe, expect, it } from "vitest";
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
});
