import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contextBudget, type ContextBudgetInput } from "./context-budget";

const json = <T,>(path: string) => JSON.parse(readFileSync(path, "utf8")) as T;

describe("presupuesto de contexto (pnpm run:context)", () => {
  it("results/context-budget.json sale tal cual del código actual", async () => {
    const budget = await contextBudget({
      official: json<ContextBudgetInput["official"]>("results/seed42-meko.json"),
      traces: json<{ traces: ContextBudgetInput["traces"] }>("results/seed42-traces.json").traces,
    });
    expect(budget).toEqual(json("results/context-budget.json"));
    // Lo que se publica del índice: sin él hay más búsquedas, pero ninguna decisión cambia; las de más no encuentran nada
    // o solo traen intentos fallidos ajenos, que dan ALLOW de 0 puntos.
    for (const s of budget.index.seeds) {
      expect(s.withoutIndex.searches).toBeGreaterThan(s.withIndex.searches);
      expect(s.extraSearches.foundNothing + s.extraSearches.gaveDecision).toBe(s.extraSearches.count);
      expect([s.sameDecisions, s.extraDecisions.allAllowWithZeroPoints, s.extraDecisions.recalledKinds]).toEqual([true, true, ["foreign_fail"]]);
    }
  });
});
