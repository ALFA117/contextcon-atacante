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
    <section id="semana-2" aria-labelledby="semana-2-titulo" className="block grid gap-6 p-5 sm:p-6 md:col-span-2 lg:col-span-6 lg:grid-cols-2">
      <div className="flex flex-col items-start gap-3">
        <span className="t-tag rounded-[4px] border-2 border-ink bg-info px-2 py-0.5">{t.tag}</span>
        <h2 id="semana-2-titulo" className="t-title text-3xl sm:text-4xl">
          {t.title}
        </h2>
        <p className="text-ink-2">{t.sub}</p>
        <p className="font-bold">{t.rule}</p>
      </div>
      <div className="flex flex-col gap-3">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="align-bottom text-[14px]">
              <th scope="col" className="pb-2 pr-3 font-bold">{t.metric}</th>
              <th scope="col" className="w-[27%] pb-2 pr-2 font-bold">{t.forget}</th>
              <th scope="col" className="w-[27%] pb-2 font-bold">{t.remember}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.label} className="border-t-[3px] border-ink">
                <th scope="row" className="py-3 pr-3 font-normal leading-snug">{r.label}</th>
                <td className="py-3 pr-2">
                  <span className="t-num inline-block min-w-12 rounded-[4px] border-2 border-ink bg-bad px-2 text-center text-2xl font-bold">{r.a}</span>
                </td>
                <td className="py-3">
                  <span className="t-num inline-block min-w-12 rounded-[4px] border-2 border-ink bg-ok px-2 text-center text-2xl font-bold">{r.b}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-[13px] text-ink-2">{t.source(run.seed, run.playbook.patterns, run.playbook.searches)}</p>
      </div>
    </section>
  );
}
