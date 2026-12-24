import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { PanelData } from "../panel-format";
import { generateDataset } from "../data/generator";
import { IsolatedMemory, LocalSharedMemory } from "./memory";
import { measure, type AttackOutcome } from "./metrics";
import { runStream } from "./pipeline";
import type { Decision } from "./types";

// Prueba dorada de la semilla 42: falla si cambia una regla, un umbral o si otra versión de Node genera otros datos.
const ds = generateDataset({ seed: 42 });
const read = <T,>(f: string) => JSON.parse(readFileSync(f, "utf8")) as T;
const shared = runStream(ds, new LocalSharedMemory());

describe("semilla 42: lo que publica el README", () => {
  it("los eventos son los mismos (huella SHA-256)", () => {
    expect(ds.events).toHaveLength(1998);
    expect(createHash("sha256").update(JSON.stringify(ds.events)).digest("hex")).toBe("68a109c8930d1ad8d07a6ede4d9a143bbcd15ccc01cd0b65bf81b523270f12e2");
  });

  it("en local: solos roban $84,500 y frenan 2 de 5; con memoria compartida, $0 y 5 de 5", async () => {
    const iso = measure(ds, await runStream(ds, new IsolatedMemory()));
    const sha = measure(ds, await shared);
    expect([iso.stolen, iso.blockedInTime, iso.caught]).toEqual([84_500, 2, 3]);
    expect([sha.stolen, sha.blockedInTime, sha.caught, sha.falseBlocks, sha.legitUsersFrozen]).toEqual([0, 5, 5, 0, 0]);
    expect([sha.memoryReads, sha.memoryWrites]).toEqual([105, 75]);
    // 1 alerta falsa (#1416), igual que en Meko. Si una regla cambia esto, hay que revisar el README.
    expect(sha.falseAlerts).toBe(1);
  });

  it("en local salen las mismas 12 alertas y bloqueos que en la corrida oficial en Meko: evento, acción, puntos y pistas", async () => {
    const official = read<{ decisions: Decision[] }>("results/seed42-meko.json");
    const flagged = (list: Decision[]) => list.filter((d) => d.action !== "ALLOW").map((d) => [d.seq, d.action, d.score, d.reasons.map((r) => [r.kind, r.points, r.fromSeq]).sort()]);
    expect(flagged(official.decisions)).toHaveLength(12);
    expect(flagged((await shared).decisions)).toEqual(flagged(official.decisions));
  });

  it("la repetición local sigue el mismo flujo que la corrida oficial en Meko: mismas señales, bloqueos y eventos impedidos", async () => {
    const official = read<{ decisions: Decision[] }>("results/seed42-meko.json");
    const panel = read<PanelData>("public/panel-data.json");
    const local = await shared;
    const blocks = (list: Decision[]) => list.filter((d) => d.action === "BLOCK").map((d) => [d.seq, d.score, d.reasons.map((r) => r.kind).sort()]);
    expect(blocks(local.decisions)).toEqual(blocks(official.decisions));
    expect([...local.prevented]).toEqual(panel.shared.prevented);
    expect(local.signals.map((s) => [s.seq, s.kind, s.agent, s.severity, s.entities])).toEqual(panel.shared.signals);
  });

  it("por ataque, en la corrida oficial: qué bloqueo evitó el primer retiro y cuántos pasos dio el atacante desde ahí", async () => {
    const m = measure(ds, await shared);
    const col = <K extends keyof AttackOutcome>(k: K) => m.attacks.map((a) => a[k]);
    expect(col("blockedSeq")).toEqual([313, 719, 676, 1370, 456]);
    expect(col("eventsAhead")).toEqual([30, 7, 3, 2, 1201]); // lo que dice results/seed42-meko.md
    // La campaña lenta se identifica en #456 (subred), pero vuelve desde una IP mexicana: el retiro lo frena la granja en #1653.
    expect(col("decisiveBlockSeq")).toEqual([313, 719, 676, 1370, 1653]);
    expect(col("attackStepsAhead")).toEqual([12, 2, 1, 2, 1]);
  });
});

describe("semilla 7 grabada en Meko (con las reglas de antes)", () => {
  it("con la definición actual de víctima, el único cliente honesto congelado es u020 (el archivo grabado decía 0)", () => {
    const seven = generateDataset({ seed: 7 });
    const run = read<{ decisions: Decision[]; shared: { legitUsersFrozen: number } }>("results/seed7-meko.json");
    // Igual que el flujo: un bloqueo congela la cuenta, salvo en un intento fallido (ahí bloquea el origen).
    const frozenAt = new Map<string, number>();
    for (const d of run.decisions) if (d.action === "BLOCK" && d.eventType !== "login_fail" && !frozenAt.has(d.userId)) frozenAt.set(d.userId, d.seq);
    const m = measure(seven, { decisions: run.decisions, frozenAt, prevented: new Set(), preventedBy: new Map(), memory: { writes: 0, reads: 0, hits: 0 }, signals: [], mode: "shared", label: "", seed: 7, ms: 0 });
    expect(m.legitUsersFrozen).toBe(1);
    expect(frozenAt.get("u020")).toBe(1671);
    expect(seven.events.filter((e) => e.userId === "u020" && e.attackId).map((e) => e.type)).toEqual(["login_fail"]);
  });
});
