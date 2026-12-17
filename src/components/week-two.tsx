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
    <section id="semana-2" aria-labelledby="semana-2-titulo" className="bg-bad py-14 sm:py-20">
      <div className="wrap">
        <h2 id="semana-2-titulo" className="t-display max-w-[14ch] text-[clamp(2.2rem,6vw,5.2rem)]">
          {t.title}
        </h2>
        <p className="mt-5 max-w-[62ch] text-lg">{t.sub}</p>
        <div className="mt-10 grid gap-y-8 sm:grid-cols-3">
          {rows.map((r) => (
            <dl key={r.label} className="flex flex-col-reverse justify-end gap-2 border-ink sm:border-l-[3px] sm:px-6 sm:first:border-l-0 sm:first:pl-0">
              <dt className="max-w-[22ch] text-lg font-bold leading-snug">{r.label}</dt>
              <dd className="t-display flex items-center gap-3 text-[clamp(4.5rem,11vw,9rem)]">
                <span className="opacity-60">
                  <span className="sr-only">{t.forget}: </span>
                  {r.a}
                </span>
                <ArrowRight className="size-[0.36em] shrink-0" strokeWidth={3} aria-hidden />
                <span className="rounded-md border-[4px] border-ink bg-ok px-[0.14em] pb-[0.03em] pt-[0.06em]">
                  <span className="sr-only">{t.remember}: </span>
                  {r.b}
                </span>
              </dd>
            </dl>
          ))}
        </div>
        <p className="mt-10 max-w-[62ch] text-lg font-bold">{t.rule}</p>
        <p className="mt-2 text-[14px]">
          {t.key} {t.source(run.seed, run.playbook.patterns, run.playbook.searches)}
        </p>
      </div>
    </section>
  );
}
