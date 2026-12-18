import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { fieldData } from "@/components/field-data";
import { HeroField } from "@/components/hero-field";
import { Panel } from "@/components/panel";
import type { PanelData } from "@/components/panel-data";
import { RobustnessBlock } from "@/components/robustness";
import { SiteNav } from "@/components/site-nav";
import { WeekTwoBlock } from "@/components/week-two";
import { DICT, type Lang } from "@/lib/i18n";

// Las cifras salen de la misma corrida que reproduce el panel (se leen al compilar).
async function hero() {
  "use cache";
  const d = JSON.parse(await readFile(join(process.cwd(), "public/panel-data.json"), "utf8")) as PanelData;
  return {
    field: fieldData(d),
    stats: {
      events: d.events.length,
      attacks: d.attacks.length,
      isoStolen: d.isolated.metrics.stolen,
      shaStolen: d.shared.metrics.stolen,
      isoInTime: d.isolated.metrics.blockedInTime,
      shaInTime: d.shared.metrics.blockedInTime,
      shaFalseAlerts: d.shared.metrics.falseAlerts,
    },
  };
}

/* La misma página en español (/) y en inglés (/en). */
export async function HomePage({ lang }: { lang: Lang }) {
  const { field, stats } = await hero();
  return (
    <div lang={lang}>
      <a href="#contenido" className="skip-link">
        {DICT[lang].skip}
      </a>
      <SiteNav lang={lang} />
      <main id="contenido" tabIndex={-1} className="outline-none">
        <HeroField lang={lang} field={field} stats={stats} />
        <Panel lang={lang} after={<><WeekTwoBlock lang={lang} /><RobustnessBlock lang={lang} /></>} />
      </main>
    </div>
  );
}
