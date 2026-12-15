import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { IntroBlock, ResultBlock, SlowAttackArt, type HeroStats } from "@/components/hero";
import { Panel } from "@/components/panel";
import type { PanelData } from "@/components/panel-data";
import { RobustnessBlock } from "@/components/robustness";
import { SiteNav } from "@/components/site-nav";
import { WeekTwoBlock } from "@/components/week-two";
import { DICT, type Lang } from "@/lib/i18n";

// Las cifras salen de la misma corrida que reproduce el panel (se leen al compilar).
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

/* La misma página en español (/) y en inglés (/en). */
export async function HomePage({ lang }: { lang: Lang }) {
  const s = await stats();
  return (
    <div lang={lang}>
      <a href="#contenido" className="skip-link">
        {DICT[lang].skip}
      </a>
      <SiteNav lang={lang} />
      {/* Retícula bento: 1 columna en celular, 2 en tableta, 6 en escritorio */}
      <main id="contenido" tabIndex={-1} className="mx-auto grid max-w-[1320px] grid-cols-1 gap-4 px-4 py-6 outline-none md:grid-cols-2 lg:grid-cols-6 lg:gap-6 lg:px-6 lg:py-8">
        <IntroBlock s={s} lang={lang} />
        <ResultBlock s={s} lang={lang} />
        <Panel lang={lang} aside={<SlowAttackArt lang={lang} />} after={<><WeekTwoBlock lang={lang} /><RobustnessBlock lang={lang} /></>} />
      </main>
    </div>
  );
}
