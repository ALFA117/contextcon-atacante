import { cacheLife } from "next/cache";
import { money } from "@/lib/format";
import type { Lang } from "@/lib/i18n";
import { HISTORY_DAYS, tryWaits } from "@/lib/try-attack";
import { TRY } from "@/lib/try-i18n";
import { PLAN_IDS, PLANS, WAITS } from "@/lib/try-plans";
import { TryBank } from "./try-bank";

/** Los tres planes con cada espera, calculados al compilar: la sección llega con su resultado aunque no haya JavaScript. */
async function plannedRuns() {
  "use cache";
  cacheLife("max");
  return Promise.all(PLAN_IDS.map((id) => tryWaits(PLANS[id])));
}

/* «Intenta robar»: el visitante arma el ataque y las mismas reglas lo juzgan en su navegador, sin memoria compartida y con ella. */
export async function TrySection({ lang }: { lang: Lang }) {
  const t = TRY[lang];
  const runs = await plannedRuns();
  return (
    <section id="intenta" aria-labelledby="intenta-titulo" className="section border-t border-line bg-surface">
      <div className="wrap">
        <h2 id="intenta-titulo" className="h2">
          {t.title}
        </h2>
        <p className="lead mt-4 max-w-[62ch]">{t.lead}</p>
        <p className="mt-4 max-w-[68ch] font-medium">{t.honest}</p>
        <noscript>
          <style>{"#intenta .solo-js{display:none}"}</style>
          <p className="mt-8 max-w-[68ch]">{t.noJs}</p>
          <table className="mt-4 text-left">
            <thead>
              <tr>
                {[t.plan, t.compare.wait, t.compare.alone, t.compare.shared].map((h) => (
                  <th key={h} scope="col" className="small py-1.5 pr-5 align-bottom font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {PLAN_IDS.flatMap((id, p) =>
                WAITS.map((w, i) => (
                  <tr key={`${id}-${w}`} className="border-t border-line">
                    <th scope="row" className="py-1.5 pr-5 font-medium">
                      {t.plans[id].t}
                    </th>
                    <td className="py-1.5 pr-5 whitespace-nowrap">{t.waits[w]}</td>
                    <td className="py-1.5 pr-5">{money(runs[p][i].alone.stolen)}</td>
                    <td className="py-1.5">{money(runs[p][i].shared.stolen)}</td>
                  </tr>
                )),
              )}
            </tbody>
          </table>
          <p className="mt-6">{t.noJsDetail(t.plans[PLAN_IDS[0]].t, t.waits[PLANS[PLAN_IDS[0]].waitMin])}</p>
        </noscript>
        <TryBank lang={lang} initial={runs[0]} />
        <p className="small mt-5 max-w-[72ch]">{t.setup(HISTORY_DAYS)}</p>
      </div>
    </section>
  );
}
