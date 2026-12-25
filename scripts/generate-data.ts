// Escribe los eventos de cada semilla en data/, en el formato que lee run:compare --events.
// Uso: pnpm data:gen [semillas] [--es]   (la terminal sale en inglés; con --es, en español)
import { writeFileSync, mkdirSync } from "node:fs";
import { CLI, cliLang } from "../src/lib/cli-i18n";
import { generateDataset } from "../src/lib/data/generator";
import { money } from "../src/lib/format";

const T = CLI[cliLang(process.argv.slice(2))].dataGen;
const seeds = process.argv.slice(2).map(Number).filter(Number.isFinite);
mkdirSync("data", { recursive: true });
for (const seed of seeds.length ? seeds : [42, 7, 1337]) {
  const ds = generateDataset({ seed });
  writeFileSync(`data/events-seed${seed}.json`, JSON.stringify(ds, null, 2));
  const attackEvents = ds.events.filter((e) => e.attackId).length;
  console.log(T.seed(seed, ds.events.length, attackEvents));
  for (const a of ds.attacks) console.log(T.attack(a.id, a.firstSeq, a.damageSeq, money(a.stolenAmount)));
}
