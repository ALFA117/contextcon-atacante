// ¿Cuánto contexto hace falta? Mide en local, sin Meko ni Groq, el tamaño de lo que leen los agentes en la semilla 42
// y cuántas búsquedas ahorra el índice local de entidades (el cálculo está en src/lib/context-budget.ts).
// Uso: pnpm run:context   → imprime el resumen y escribe results/context-budget.json
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { contextBudget, contextSummary, type ContextBudgetInput } from "../src/lib/context-budget";

const OUT = "results/context-budget.json";
const json = <T>(path: string) => JSON.parse(readFileSync(path, "utf8")) as T;

async function main() {
  const budget = await contextBudget({
    official: json<ContextBudgetInput["official"]>("results/seed42-meko.json"),
    traces: json<{ traces: ContextBudgetInput["traces"] }>("results/seed42-traces.json").traces,
  });
  mkdirSync("results", { recursive: true });
  // Las listas cortas (campos, tipos) en una línea, como results/robustness-*.json.
  writeFileSync(OUT, JSON.stringify(budget, null, 2).replace(/\[[^[\]{}]*\]/g, (a) => a.replace(/\s+/g, "")) + "\n");
  console.log([...contextSummary(budget), `→ ${OUT}`].join("\n"));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
