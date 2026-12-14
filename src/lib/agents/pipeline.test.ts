import { describe, expect, it } from "vitest";
import { generateDataset } from "../data/generator";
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
