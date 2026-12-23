import { describe, expect, it } from "vitest";
import { generateDataset } from "../data/generator";
import type { AuthEvent, Dataset } from "../data/types";
import { IsolatedMemory, LocalSharedMemory } from "./memory";
import { measure } from "./metrics";
import { runStream } from "./pipeline";

describe.each([42, 7, 1337])("semilla %i: memoria compartida vs. silos", (seed) => {
  const ds = generateDataset({ seed });

  it("con memoria compartida detecta los 5 ataques y roban mucho menos", async () => {
    const iso = measure(ds, await runStream(ds, new IsolatedMemory()));
    const shared = measure(ds, await runStream(ds, new LocalSharedMemory()));

    expect(shared.caught).toBe(5);
    expect(shared.caught).toBeGreaterThan(iso.caught);
    expect(shared.stolen).toBeLessThan(iso.stolen * 0.1);
    expect(shared.legitUsersFrozen).toBeLessThanOrEqual(1);
  });

  it("el ataque lento solo se frena con memoria", async () => {
    const iso = measure(ds, await runStream(ds, new IsolatedMemory()));
    const shared = measure(ds, await runStream(ds, new LocalSharedMemory()));
    const slow = (m: typeof iso) => m.attacks.find((a) => a.kind === "low_and_slow")!;

    expect(slow(iso).stolen).toBeGreaterThan(0);
    expect(slow(shared).stolen).toBe(0);
  });

  it("los ataques fáciles los atrapan los dos (la diferencia no es truco)", async () => {
    const iso = measure(ds, await runStream(ds, new IsolatedMemory()));
    for (const kind of ["credential_stuffing", "impossible_travel"]) {
      expect(iso.attacks.find((a) => a.kind === kind)!.blockedSeq).not.toBeNull();
    }
  });
});

describe("una IP que ya hizo fuerza bruta (ip_known_bad) en el flujo completo", () => {
  // 5 intentos fallidos en 5 cuentas en 4 minutos y luego un acceso desde la misma IP, a la cuenta u6.
  const stream = (ip: string, country: string, city: string): Dataset => {
    const events: AuthEvent[] = [1, 2, 3, 4, 5, 6].map((n, seq) => ({
      seq,
      id: `e${seq}`,
      ts: new Date(Date.UTC(2027, 0, 4, 12, seq)).toISOString(),
      userId: `u${n}`,
      type: n === 6 ? "login_ok" : "login_fail",
      ip,
      country,
      city,
      lat: 19.43,
      lon: -99.13,
      deviceId: `dev-${n}`,
      attackId: "A1-credential_stuffing",
    }));
    return { seed: 0, generatedAt: "", users: 6, events, attacks: [] };
  };

  it("desde una IP mexicana la fuerza bruta solo avisa, y el siguiente evento de esa IP suma ip_known_bad y se bloquea", async () => {
    const ds = stream("189.9.9.9", "MX", "CDMX");
    const shared = await runStream(ds, new LocalSharedMemory());
    expect(shared.decisions.map((d) => [d.seq, d.action, d.score])).toEqual([[4, "ALERT", 3], [5, "BLOCK", 6]]);
    expect(shared.decisions[1].reasons.map((r) => r.kind).sort()).toEqual(["ip_bruteforce", "ip_known_bad"]);
    expect(shared.frozenAt.get("u6")).toBe(5);
    // Sin memoria compartida el Investigador no sabe de la fuerza bruta: solo ve ip_known_bad y avisa.
    const alone = await runStream(ds, new IsolatedMemory());
    expect(alone.decisions.map((d) => [d.seq, d.action, d.score])).toEqual([[4, "ALERT", 3], [5, "ALERT", 3]]);
  });

  it("desde una IP extranjera el origen se bloquea en el mismo evento, así que esa rama no llega a usarse", async () => {
    const shared = await runStream(stream("45.83.1.1", "NL", "Ámsterdam"), new LocalSharedMemory());
    expect(shared.decisions.map((d) => [d.seq, d.action])).toEqual([[0, "ALLOW"], [1, "ALLOW"], [2, "ALLOW"], [3, "ALLOW"], [4, "BLOCK"]]);
    expect(shared.preventedBy.get(5)).toBe(4); // el acceso de u6 ya no ocurre
    expect(shared.signals.some((s) => s.kind === "ip_known_bad")).toBe(false);
  });
});
