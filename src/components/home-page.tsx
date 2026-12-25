import { fieldData } from "@/components/field-data";
import { HeroField } from "@/components/hero-field";
import { CheckSection, FarmSection, HardSection, MekoSection } from "@/components/home-sections";
import { Panel } from "@/components/panel";
import { RobustnessBlock } from "@/components/robustness";
import { SiteNav } from "@/components/site-nav";
import { TrySection } from "@/components/try-section";
import { WeekTwoBlock } from "@/components/week-two";
import { DICT, type Lang } from "@/lib/i18n";
import { loadRun } from "@/lib/run-data";

/* La misma página en español (/) y en inglés (/en). Cuenta una historia: el problema, por qué es difícil, un caso,
   qué hace Meko, la prueba completa, los costos, un intento propio y cómo revisarlo. Las cifras salen de la corrida publicada (se leen al compilar). */
export async function HomePage({ lang }: { lang: Lang }) {
  const d = await loadRun();
  const stats = {
    events: d.events.length,
    attacks: d.attacks.length,
    isoStolen: d.isolated.metrics.stolen,
    shaStolen: d.shared.metrics.stolen,
    isoInTime: d.isolated.metrics.blockedInTime,
    shaInTime: d.shared.metrics.blockedInTime,
    shaFalseAlerts: d.shared.metrics.falseAlerts,
  };
  return (
    <div lang={lang}>
      <a href="#contenido" className="skip-link">
        {DICT[lang].skip}
      </a>
      <SiteNav lang={lang} />
      <main id="contenido" tabIndex={-1} className="outline-none">
        <HeroField lang={lang} field={fieldData(d)} stats={stats} />
        <HardSection lang={lang} d={d} />
        <FarmSection lang={lang} d={d} />
        <MekoSection lang={lang} d={d} />
        <Panel
          lang={lang}
          after={
            <>
              <WeekTwoBlock lang={lang} />
              <RobustnessBlock lang={lang} />
              <TrySection lang={lang} />
              <CheckSection lang={lang} reports={d.explainTotals?.artifacts ?? 0} />
            </>
          }
        />
      </main>
    </div>
  );
}
