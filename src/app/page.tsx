import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { Hero, type HeroStats } from "@/components/hero";
import { Panel } from "@/components/panel";
import type { PanelData } from "@/components/panel-data";
import { SiteNav } from "@/components/site-nav";

// Las cifras del hero salen de la misma corrida que reproduce el panel (se leen al compilar).
async function stats(): Promise<HeroStats> {
  "use cache";
  const d = JSON.parse(await readFile(join(process.cwd(), "public/panel-data.json"), "utf8")) as PanelData;
  return {
    events: d.events.length,
    attacks: d.attacks.length,
    isoStolen: d.isolated.metrics.stolen,
    shaStolen: d.shared.metrics.stolen,
    isoInTime: d.isolated.metrics.blockedInTime,
    shaInTime: d.shared.metrics.blockedInTime,
    meko: d.source.meko,
    seed: d.seed,
  };
}

export default async function Home() {
  return (
    <>
      <SiteNav />
      <main id="contenido" tabIndex={-1} className="outline-none">
        <Hero s={await stats()} />
        <Panel />
      </main>
    </>
  );
}
