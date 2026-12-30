import { DICT, money, type Lang } from "@/lib/i18n";
import study from "../../results/robustness-301-500.json";

const MAX = 90_000;
const W = 1000;
const H = 72;
/** Una corrida = un punto. La altura solo los separa (patrón fijo), el dato es la posición horizontal. */
const dots = (xs: number[]) => xs.map((v, i) => `M${(12 + (v / MAX) * (W - 24)).toFixed(1)} ${(8 + ((i * 61) % 100) * ((H - 18) / 100)).toFixed(1)}h0`).join("");

/* El mismo experimento en 200 semillas que no se usaron para ajustar las reglas, con un control: silos con memoria larga. */
export function RobustnessBlock({ lang = "es" }: { lang?: Lang }) {
  const t = DICT[lang].robust;
  const { silos, silosLong, shared } = study.summary;
  const rows = [
    { label: t.silos, d: silos, color: "var(--bad)", text: "text-bad" },
    { label: t.silosLong, d: silosLong, color: "var(--bad)", text: "text-bad" },
    { label: t.shared, d: shared, color: "var(--brand)", text: "memo w-fit" },
  ];
  return (
    <section id="semillas" aria-labelledby="semillas-titulo" className="section">
      <div className="wrap">
      <div className="panel p-5 sm:p-8 lg:p-12">
      <h2 id="semillas-titulo" className="h2">
        {t.title}
      </h2>
      <p className="lead mt-4 max-w-[60ch]">{t.sub}</p>
      <div className="mt-12 flex flex-col gap-10 lg:gap-8">
        {rows.map((r) => (
          <div key={r.label} className="grid gap-x-10 gap-y-4 lg:grid-cols-[150px_1fr_470px] lg:items-center">
            <h3 className="h3">{r.label}</h3>
            <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-16 w-full overflow-visible" role="img" aria-label={t.plot(r.label, money(r.d.stolenMean))}>
              <line x1="0" x2={W} y1={H} y2={H} stroke="var(--line-strong)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
              <path d={dots(r.d.stolenBySeed)} stroke={r.color} strokeOpacity="0.55" strokeWidth="6" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            </svg>
            {/* En celular el eje común de abajo no se ve: cada gráfica lleva sus extremos. */}
            <div className="small -mt-3 flex justify-between lg:hidden" aria-hidden>
              <span>$0</span>
              <span>$90,000</span>
            </div>
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-[1.3fr_1.1fr_1fr_1.1fr]">
              {[
                [t.stolen, money(r.d.stolenMean), r.text],
                [t.stopped, r.d.stoppedInTime.toFixed(1), ""],
                [t.falseAlerts, r.d.falseAlerts.toFixed(1), ""],
                [t.falseBlocks, String(Number(r.d.falseBlocks.toFixed(3))), ""],
              ].map(([label, value, color], i) => (
                <div key={label} className="flex flex-col-reverse justify-end">
                  <dt className="small">{label}</dt>
                  <dd className={i === 0 ? `fig-2 ${color}` : "text-[1.25rem] font-medium leading-[1.44]"}>{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
        <div className="small -mt-6 hidden gap-x-10 lg:grid lg:grid-cols-[150px_1fr_470px]" aria-hidden>
          <div className="col-start-2 flex justify-between">
            <span>$0</span>
            <span>{t.axis}</span>
            <span>$90,000</span>
          </div>
        </div>
      </div>
      <div className="mt-12 flex max-w-[68ch] flex-col gap-4">
        <p className="font-semibold">{t.rule}</p>
        <p>{t.cost(shared.runsWithZeroStolen, study.runs, money(shared.stolenMax), shared.runsFreezingLegitUser)}</p>
        <p className="small">{t.source(study.from, study.to)}</p>
      </div>
      </div>
      </div>
    </section>
  );
}
