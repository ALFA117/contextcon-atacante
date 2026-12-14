import { writeFileSync, mkdirSync } from "node:fs";
import { generateDataset } from "../src/lib/data/generator";

const seeds = process.argv.slice(2).map(Number).filter(Number.isFinite);
mkdirSync("data", { recursive: true });
for (const seed of seeds.length ? seeds : [42, 7, 1337]) {
  const ds = generateDataset({ seed });
  writeFileSync(`data/events-seed${seed}.json`, JSON.stringify(ds, null, 2));
  const attackEvents = ds.events.filter((e) => e.attackId).length;
  console.log(`seed ${seed}: ${ds.events.length} eventos (${attackEvents} de ataque)`);
  for (const a of ds.attacks)
    console.log(`  ${a.id.padEnd(24)} desde #${a.firstSeq}  daño en #${a.damageSeq}  robado $${a.stolenAmount.toLocaleString("es-MX")}`);
}
