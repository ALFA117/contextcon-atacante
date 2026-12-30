import { ArrowRight } from "lucide-react";
import { DICT, type Lang } from "@/lib/i18n";
import run from "../../results/week2-seed7-meko.json";

/* Semana 2: qué tan lejos llega la misma banda con y sin los patrones confirmados (corrida real en Meko). */
export function WeekTwoBlock({ lang = "es" }: { lang?: Lang }) {
  const t = DICT[lang].week2;
  const rows = [
    { label: t.entered, a: run.forget.farmAccountsEntered, b: run.remember.farmAccountsEntered },
    { label: t.tried, a: run.forget.slowAttempts, b: run.remember.slowAttempts },
    { label: t.firstBlock, a: run.forget.farmFirstBlock, b: run.remember.farmFirstBlock },
  ];
  return (
    <section id="semana-2" aria-labelledby="semana-2-titulo" className="section">
      <div className="wrap">
        <div className="rounded-[28px] en-lima p-5 sm:p-10 lg:p-14">
        <h2 id="semana-2-titulo" className="h2 max-w-[30ch]">
          {t.title}
        </h2>
        <p className="lead mt-4 max-w-[60ch] text-on-soft!">{t.sub}</p>
        <div className="mt-12 grid gap-10 md:grid-cols-3">
          {rows.map((r) => (
            <dl key={r.label}>
              <dt className="max-w-[24ch] font-semibold">{r.label}</dt>
              <dd className="mt-4 flex items-start gap-4">
                <span className="flex flex-col gap-1">
                  <span className="fig-1 opacity-70">{r.a}</span>
                  <span className="text-[15px] xl:whitespace-nowrap">{t.forget}</span>
                </span>
                <ArrowRight className="mt-4 size-6 shrink-0 " strokeWidth={2} aria-hidden />
                <span className="flex flex-col gap-1">
                  <span className="fig-1 -ml-[0.2em] w-fit rounded-[10px] bg-on-soft px-[0.2em] py-[0.06em] text-brand-soft">{r.b}</span>
                  <span className="text-[15px] xl:whitespace-nowrap">{t.remember}</span>
                </span>
              </dd>
            </dl>
          ))}
        </div>
        <p className="mt-12 max-w-[64ch]">{t.rule}</p>
        <p className="mt-3 text-[15px]">{t.source(run.seed, run.playbook.patterns, run.playbook.searches)}</p>
        </div>
      </div>
    </section>
  );
}
