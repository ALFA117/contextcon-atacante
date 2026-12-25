// ¿Cuánto contexto hace falta? Mide en local, sin Meko ni Groq, el tamaño de lo que leen los agentes en la semilla 42
// y cuántas búsquedas ahorra el índice local de entidades (el cálculo está en src/lib/context-budget.ts).
// Uso: pnpm run:context [--es]   → imprime el resumen y escribe results/context-budget.json
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { argsError, CLI, cliLang } from "../src/lib/cli-i18n";
import { contextBudget, contextSummary, type ContextBudgetInput } from "../src/lib/context-budget";

const OUT = "results/context-budget.json";
const LANG = cliLang(process.argv.slice(2));
const json = <T>(path: string) => JSON.parse(readFileSync(path, "utf8")) as T;

async function main() {
  try {
    parseArgs({ args: process.argv.slice(2), options: { es: { type: "boolean" } } });
  } catch (e) {
    console.error(`${argsError(e, LANG)}\n${CLI[LANG].usage} pnpm run:context [--es]`);
    process.exit(2);
  }
  const budget = await contextBudget({
    official: json<ContextBudgetInput["official"]>("results/seed42-meko.json"),
    traces: json<{ traces: ContextBudgetInput["traces"] }>("results/seed42-traces.json").traces,
  });
  mkdirSync("results", { recursive: true });
  // Las listas cortas (campos, tipos) en una línea, como results/robustness-*.json.
  writeFileSync(OUT, JSON.stringify(budget, null, 2).replace(/\[[^[\]{}]*\]/g, (a) => a.replace(/\s+/g, "")) + "\n");
  console.log([...contextSummary(budget, LANG), `→ ${OUT}`].join("\n"));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
