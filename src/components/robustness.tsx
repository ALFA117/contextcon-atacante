import { DICT, money, type Lang } from "@/lib/i18n";
import study from "../../results/robustness-301-500.json";

/* El mismo experimento en 200 semillas que no se usaron para ajustar las reglas, con un control: silos con memoria larga. */
export function RobustnessBlock({ lang = "es" }: { lang?: Lang }) {
  const t = DICT[lang].robust;
  const { silos, silosLong, shared } = study.summary;
  const cols = [
    { key: "silos", label: t.silos, d: silos, tone: "bg-bad" },
    { key: "silosLong", label: t.silosLong, d: silosLong, tone: "bg-bad" },
    { key: "shared", label: t.shared, d: shared, tone: "bg-ok" },
  ];
  const rows: { label: string; show: (d: typeof silos) => string; strong?: boolean }[] = [
    { label: t.stopped, show: (d) => d.stoppedInTime.toFixed(1), strong: true },
    { label: t.stolen, show: (d) => money(d.stolenMean), strong: true },
    { label: t.falseAlerts, show: (d) => d.falseAlerts.toFixed(1) },
    { label: t.frozen, show: (d) => `${d.runsFreezingLegitUser} / ${study.runs}` },
  ];
  return (
    <section id="semillas" aria-labelledby="semillas-titulo" className="block grid gap-6 p-5 sm:p-6 md:col-span-2 lg:col-span-6 lg:grid-cols-[2fr_3fr]">
      <div className="flex flex-col items-start gap-3">
        <span className="t-tag rounded-[4px] border-2 border-ink bg-info px-2 py-0.5">{t.tag}</span>
        <h2 id="semillas-titulo" className="t-title text-3xl sm:text-4xl">
          {t.title}
        </h2>
        <p className="text-ink-2">{t.sub}</p>
        <p className="font-bold">{t.rule}</p>
      </div>
      <div className="flex min-w-0 flex-col gap-3">
        <p className="t-tag sm:hidden">{t.metric}</p>
        <table className="w-full table-fixed border-collapse text-left">
          <thead>
            <tr className="align-bottom text-[13px] sm:text-[14px]">
              <th scope="col" className="hidden w-[34%] pb-2 pr-3 font-bold sm:table-cell">{t.metric}</th>
              {cols.map((c) => (
                <th key={c.key} scope="col" className="pb-2 pr-2 font-bold leading-snug">{c.label}</th>
              ))}
            </tr>
          </thead>
          {/* En celular la etiqueta de cada fila ocupa su propio renglón para que quepan las tres columnas. */}
          {rows.map((r) => (
            <tbody key={r.label} className="border-t-[3px] border-ink">
              <tr className="sm:hidden">
                <th scope="rowgroup" colSpan={3} className="pt-2 text-[14px] font-normal">{r.label}</th>
              </tr>
              <tr>
                <th scope="row" className="hidden py-3 pr-3 font-normal leading-snug sm:table-cell">{r.label}</th>
                {cols.map((c) => (
                  <td key={c.key} className="py-2 pr-2 sm:py-3">
                    <span className={`t-num inline-block font-bold ${r.strong ? `rounded-[4px] border-2 border-ink px-1.5 text-[15px] sm:px-2 sm:text-xl ${c.tone}` : "text-[15px] sm:text-lg"}`}>{r.show(c.d)}</span>
                  </td>
                ))}
              </tr>
            </tbody>
          ))}
        </table>
        <p className="text-[14px]">{t.cost(shared.runsWithZeroStolen, study.runs, money(shared.stolenMax))}</p>
        <p className="text-[13px] text-ink-2">{t.source(study.from, study.to)}</p>
      </div>
    </section>
  );
}
