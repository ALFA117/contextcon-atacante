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
    <section id="semana-2" aria-labelledby="semana-2-titulo" className="section bg-brand-wash">
      <div className="wrap">
        <h2 id="semana-2-titulo" className="h2 max-w-[30ch]">
          {t.title}
        </h2>
        <p className="lead mt-4 max-w-[60ch]">{t.sub}</p>
        <div className="mt-12 grid gap-10 md:grid-cols-3">
          {rows.map((r) => (
            <dl key={r.label}>
              <dt className="max-w-[24ch] font-semibold">{r.label}</dt>
              <dd className="mt-4 flex items-end gap-5">
                <span className="flex flex-col gap-1">
                  <span className="fig-1 text-ink-2">{r.a}</span>
                  <span className="small">{t.forget}</span>
                </span>
                <ArrowRight className="mb-9 size-6 shrink-0 text-ink-2" strokeWidth={2} aria-hidden />
                <span className="flex flex-col gap-1">
                  <span className="fig-1 memo w-fit">{r.b}</span>
                  <span className="small">{t.remember}</span>
                </span>
              </dd>
            </dl>
          ))}
        </div>
        <p className="mt-12 max-w-[64ch]">{t.rule}</p>
        <p className="small mt-3">{t.source(run.seed, run.playbook.patterns, run.playbook.searches)}</p>
      </div>
    </section>
  );
}
