import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { generateDataset } from "../data/generator";
import type { Dataset } from "../data/types";
import { IsolatedMemory, LocalSharedMemory, type SignalMemory } from "./memory";
import { runStream, type RunOptions, type RunResult } from "./pipeline";
import { confirmPatterns, LocalPlaybook } from "./playbook";
import type { Decision } from "./types";
import { weekTwo } from "./week2";

// Los agentes no ven la respuesta correcta (attackId): solo sirve para medir. Si la vieran, quitarla cambiaría algo.

/** Los mismos eventos con todas las etiquetas en null y sin la lista de ataques. */
const unlabeled = (ds: Dataset): Dataset => ({ ...ds, attacks: [], events: ds.events.map((e) => ({ ...e, attackId: null })) });

/** Los mismos eventos, pero leer su etiqueta lanza un error: así se ve si algún agente la toca. */
const sealed = (ds: Dataset): Dataset => ({
  ...ds,
  attacks: [],
  events: ds.events.map(
    (e) =>
      new Proxy(e, {
        get(target, key, receiver) {
          if (key === "attackId") throw new Error(`Se leyó la etiqueta del evento #${target.seq}`);
          return Reflect.get(target, key, receiver);
        },
      }),
  ),
});

/** Todo lo que decide el flujo. Las señales van sin su id, que sale de un contador global y cambia entre corridas. */
const outcome = (r: RunResult) => ({
  decisions: r.decisions,
  signals: r.signals.map((s) => [s.seq, s.kind, s.agent, s.severity, s.entities, s.text]),
  prevented: [...r.prevented],
  preventedBy: [...r.preventedBy],
  frozenAt: [...r.frozenAt],
  memory: r.memory,
});

const both = (ds: Dataset, memory: () => SignalMemory, opts: RunOptions = {}) =>
  Promise.all([runStream(ds, memory(), opts), runStream(unlabeled(ds), memory(), opts)]);

const official = JSON.parse(readFileSync("results/seed42-meko.json", "utf8")) as { decisions: Decision[] };
const week1 = generateDataset({ seed: 42 });
const playbook = () => new LocalPlaybook(confirmPatterns(week1, official, "semana 1"));

describe("los agentes deciden sin ver las etiquetas", () => {
  it.each([42, 7, 1337])("semilla %i: con todas las etiquetas en null salen las mismas decisiones, señales y bloqueos", async (seed) => {
    const ds = generateDataset({ seed });
    for (const memory of [() => new IsolatedMemory(), () => new LocalSharedMemory()]) {
      const [labeled, blind] = await both(ds, memory);
      expect(outcome(blind)).toEqual(outcome(labeled));
    }
  });

  it("semana 2 (semilla 7), con los patrones de la semana 1: lo mismo", async () => {
    const [labeled, blind] = await both(weekTwo(week1, 7), () => new LocalSharedMemory(), { playbook: playbook() });
    expect(labeled.decisions.some((d) => d.reasons.some((r) => r.kind === "known_pattern"))).toBe(true);
    expect(outcome(blind)).toEqual(outcome(labeled));
  });

  it("ningún vigilante ni el Investigador lee el campo attackId", async () => {
    const ds = generateDataset({ seed: 42 });
    const expected = await runStream(ds, new LocalSharedMemory());
    expect(outcome(await runStream(sealed(ds), new LocalSharedMemory()))).toEqual(outcome(expected));
    await expect(runStream(sealed(ds), new IsolatedMemory())).resolves.toBeDefined();
    await expect(runStream(sealed(weekTwo(week1, 7)), new LocalSharedMemory(), { playbook: playbook() })).resolves.toBeDefined();
    // Y la trampa funciona: medir sí lee la etiqueta.
    expect(() => sealed(ds).events[0].attackId).toThrow(/etiqueta del evento #0/);
  });
});
