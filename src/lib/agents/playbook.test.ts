import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { generateDataset } from "../data/generator";
import { LocalSharedMemory } from "./memory";
import { measure } from "./metrics";
import { runStream } from "./pipeline";
import { confirmPatterns, LocalPlaybook, parsePatterns } from "./playbook";
import type { Decision } from "./types";
import { returnOutcome, weekTwo } from "./week2";

const week1 = generateDataset({ seed: 42 });
const learn = async () => confirmPatterns(week1, await runStream(week1, new LocalSharedMemory()), "semana 1");

describe("patrones confirmados entre semanas", () => {
  it("solo guarda infraestructura de ataques reales (ningún cliente legítimo)", async () => {
    const patterns = await learn();
    const bad = new Set(week1.attacks.flatMap((a) => [...a.devices.map((d) => `device:${d}`), ...a.ips.flatMap((i) => [`ip:${i}`, `subnet:${i.split(".").slice(0, 3).join(".")}`])]));
    expect(patterns.map((p) => p.kind).sort()).toEqual(["device_farm", "ip_bruteforce", "slow_campaign"]);
    for (const p of patterns) expect(bad.has(p.entity)).toBe(true);
  });

  it("una granja de 2 puntos (posible tableta familiar) no se aprende aunque la cuenta termine bloqueada por otra razón", () => {
    const e = week1.events[10];
    const d: Decision = { seq: e.seq, eventId: e.id, userId: e.userId, eventType: e.type, action: "BLOCK", score: 4, memoryHits: 3, reasons: [
      { kind: "account_change", points: 1, agent: "vigilante-comportamiento", fromSeq: e.seq, detail: "" },
      { kind: "new_device", points: 1, agent: "vigilante-dispositivos", fromSeq: e.seq, detail: "" },
      { kind: "device_farm", points: 2, agent: "investigador", fromSeq: 1, detail: "", entity: `device:${e.deviceId}` },
    ] };
    expect(confirmPatterns(week1, { decisions: [d] }, "semana 1")).toEqual([]);
    expect(confirmPatterns(week1, { decisions: [{ ...d, reasons: d.reasons.map((r) => (r.kind === "device_farm" ? { ...r, points: 3 } : r)) }] }, "semana 1")).toHaveLength(1);
  });

  it("el patrón se puede leer desde el texto guardado", async () => {
    for (const p of await learn()) expect(parsePatterns(JSON.stringify({ text: p.text }))[0]).toMatchObject({ kind: p.kind, entity: p.entity, seq: p.seq });
  });

  it.each([7, 1337, 2024, 99])("semana 2 (semilla %i): frena a la banda en su primer movimiento", async (seed) => {
    const ds = weekTwo(week1, seed);
    const before = await runStream(ds, new LocalSharedMemory());
    const after = await runStream(ds, new LocalSharedMemory(), { playbook: new LocalPlaybook(await learn()) });
    const [a, b] = [returnOutcome(ds, before), returnOutcome(ds, after)];
    expect(a.farmFirstBlock).toBeGreaterThan(1);
    expect(b.slowAttempts).toBe(0); // la subred se bloquea en su primer intento
    expect(b.farmAccountsEntered).toBeLessThan(a.farmAccountsEntered);
    // La primera cuenta que toca la granja siempre queda marcada. Se bloquea si hay además una señal de hoy;
    // en una cuenta casi nueva (semilla 1337) solo se avisa: un recuerdo por sí solo no congela a nadie.
    const first = ds.events.find((e) => e.attackId?.endsWith("device_farm"))!;
    const d = after.decisions.find((x) => x.seq === first.seq)!;
    expect(d.action).toBe(d.reasons.length > 1 ? "BLOCK" : "ALERT");
    expect(measure(ds, after).falseBlocks).toBeLessThanOrEqual(measure(ds, before).falseBlocks);
  });

  it("semana 2 (semilla 7): las cifras publicadas no dependen del texto de las explicaciones", async () => {
    // Mismos patrones que la corrida publicada: salen de las decisiones grabadas de la semana 1 en Meko (como scripts/week2.ts).
    const official = JSON.parse(readFileSync("results/seed42-meko.json", "utf8")) as { decisions: Decision[] };
    const patterns = confirmPatterns(week1, official, "semana 1");
    const ds = weekTwo(week1, 7);
    const run = await runStream(ds, new LocalSharedMemory(), { playbook: new LocalPlaybook(patterns) });
    expect(run.decisions.filter((d) => d.reasons.some((r) => r.kind === "known_pattern"))).toHaveLength(10); // las 10 trazas de la semana 2
    expect(run.memory.reads).toBe(99); // README.es.md: «99 (+2 de patrones)»

    // Tras el primer bloqueo de la subred conocida, ya no hay decisiones desde ella: el resto de la campaña no ocurre.
    const known = patterns.find((p) => p.kind === "slow_campaign")!.entity;
    const fromNet = (seq: number) => `subnet:${ds.events[seq].ip.split(".").slice(0, 3).join(".")}` === known;
    const first = run.decisions.find((d) => d.action === "BLOCK" && fromNet(d.seq))!;
    expect(first.reasons.find((r) => r.kind === "known_pattern")?.entity).toBe(known);
    expect(run.decisions.filter((d) => d.seq > first.seq && fromNet(d.seq))).toEqual([]);
    expect(ds.events.filter((e) => e.seq > first.seq && fromNet(e.seq)).every((e) => run.prevented.has(e.seq))).toBe(true);
  });

  it("control: si la banda NO vuelve, recordar no cambia nada (no hay truco)", async () => {
    const ds = generateDataset({ seed: 7 });
    const before = await runStream(ds, new LocalSharedMemory());
    const after = await runStream(ds, new LocalSharedMemory(), { playbook: new LocalPlaybook(await learn()) });
    expect(after.decisions).toEqual(before.decisions);
  });
});
