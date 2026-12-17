import { DICT, money, type Lang } from "@/lib/i18n";
import study from "../../results/robustness-301-500.json";

const MAX = 90_000;
const W = 1000;
const H = 96;
/** Una corrida = un punto. La altura solo los separa (patrón fijo), el dato es la posición horizontal. */
const dots = (xs: number[]) => xs.map((v, i) => `M${(12 + (v / MAX) * (W - 24)).toFixed(1)} ${(10 + ((i * 61) % 100) * ((H - 20) / 100)).toFixed(1)}h0`).join("");

/* El mismo experimento en 200 semillas que no se usaron para ajustar las reglas, con un control: silos con memoria larga. */
export function RobustnessBlock({ lang = "es" }: { lang?: Lang }) {
  const t = DICT[lang].robust;
  const { silos, silosLong, shared } = study.summary;
  const rows = [
    { label: t.silos, d: silos, color: "var(--bad)" },
    { label: t.silosLong, d: silosLong, color: "var(--bad)" },
    { label: t.shared, d: shared, color: "var(--ok)" },
  ];
  return (
    <section id="semillas" aria-labelledby="semillas-titulo" className="wrap py-14 sm:py-20">
      <div className="grid gap-x-12 gap-y-5 lg:grid-cols-2 lg:items-end">
        <h2 id="semillas-titulo" className="t-display text-[clamp(2.2rem,5.4vw,4.6rem)]">
          {t.title}
        </h2>
        <div className="flex max-w-[60ch] flex-col gap-3 text-lg">
          <p>{t.sub}</p>
          <p className="font-bold">{t.rule}</p>
        </div>
      </div>
      <div className="mt-10">
        {rows.map((r) => (
          <div key={r.label} className="grid gap-x-8 gap-y-3 border-t-[3px] border-ink py-5 lg:grid-cols-[230px_1fr_330px] lg:items-center">
            <h3 className="t-title text-xl">{r.label}</h3>
            <div>
              <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-20 w-full overflow-visible sm:h-24" role="img" aria-label={t.plot(r.label, money(r.d.stolenMean))}>
                <line x1="12" x2={W - 12} y1={H} y2={H} stroke="var(--ink)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
                <path d={dots(r.d.stolenBySeed)} stroke="var(--ink)" strokeWidth="8.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                <path d={dots(r.d.stolenBySeed)} stroke={r.color} strokeWidth="5.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
              </svg>
            </div>
            <dl className="grid grid-cols-3 gap-3">
              <div className="flex flex-col-reverse justify-end">
                <dt className="text-[14px] leading-snug">{t.stolen}</dt>
                <dd className="t-title text-2xl">{money(r.d.stolenMean)}</dd>
              </div>
              <div className="flex flex-col-reverse justify-end">
                <dt className="text-[14px] leading-snug">{t.stopped}</dt>
                <dd className="t-title text-2xl">{r.d.stoppedInTime.toFixed(1)}</dd>
              </div>
              <div className="flex flex-col-reverse justify-end">
                <dt className="text-[14px] leading-snug">{t.falseAlerts}</dt>
                <dd className="t-title text-2xl">{r.d.falseAlerts.toFixed(1)}</dd>
              </div>
            </dl>
          </div>
        ))}
        <div className="grid gap-x-8 border-t-[3px] border-ink pt-2 lg:grid-cols-[230px_1fr_330px]" aria-hidden>
          <div className="t-num flex justify-between text-[13px] font-bold lg:col-start-2">
            <span>$0</span>
            <span>{t.axis}</span>
            <span>$90,000</span>
          </div>
        </div>
      </div>
      <p className="mt-6 max-w-[80ch]">{t.cost(shared.runsWithZeroStolen, study.runs, money(shared.stolenMax), shared.runsFreezingLegitUser)}</p>
      <p className="mt-2 text-[14px] text-ink-2">{t.source(study.from, study.to)}</p>
    </section>
  );
}
