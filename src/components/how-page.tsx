import { ArrowDown, ArrowRight, Ban, Check, Database, Eye, Search, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { Outcome } from "@/components/outcome";
import { Photo } from "./scene-image";
import { SiteNav } from "@/components/site-nav";
import { buttonClass } from "@/components/button-class";
import { money } from "@/lib/format";
import { HOW, type HowStats } from "@/lib/how-i18n";
import { CENTRO_PATH, DICT, type Lang } from "@/lib/i18n";
import { farmCase, loadRun } from "@/lib/run-data";

const SW = 2;

export async function HowPage({ lang }: { lang: Lang }) {
  const h = HOW[lang];
  const d = await loadRun();
  const c = farmCase(d);
  const stats: HowStats = {
    events: d.events.length.toLocaleString("en-US"),
    writes: d.shared.metrics.memoryWrites,
    reads: d.shared.metrics.memoryReads,
    model: d.explainModel ?? "",
    explained: d.explainTotals?.calls ?? 0,
  };
  const time = (iso: string) => h.time(new Date(iso));
  const home = DICT[lang].home;
  const other = HOW[lang === "es" ? "en" : "es"].path;

  const rows = [
    ...c.logins.map((e, i) => ({ at: time(e[1]), seq: e[0], what: h.loginWhat(i, e[2], e[4], e[7]), alone: h.logins[i].alone, meko: h.logins[i].meko, last: i === c.logins.length - 1, payout: false })),
    { at: time(c.payout[1]), seq: c.payout[0], what: h.payout.what(c.payout[2], money(c.payout[8])), alone: h.payout.alone(money(c.payout[8])), meko: h.payout.meko, last: true, payout: true },
  ];

  return (
    <div lang={lang}>
      <a href="#contenido" className="skip-link">
        {DICT[lang].skip}
      </a>
      <SiteNav lang={lang} page="how" otherHref={other} />
      <main id="contenido" tabIndex={-1} className="outline-none">
        <section aria-labelledby="como-titulo" className="pb-12">
          <div className="wrap grid items-center gap-x-12 gap-y-8 pt-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:pt-6">
            <div>
              <h1 id="como-titulo" className="h1 h1-hero">
                {h.h1}
              </h1>
              <p className="lead mt-5 max-w-[40ch] lg:mt-7">{h.lead}</p>
            </div>
            <div className="aspect-[9/7] overflow-hidden rounded-[28px]">
              <Photo name="tejedor" width={1152} height={896} first />
            </div>
          </div>
          <div className="wrap">
            <Diagram h={h} />
          </div>
        </section>

        <section aria-labelledby="pasos-titulo" className="section">
          <div className="wrap">
            <h2 id="pasos-titulo" className="h2">
              {h.stepsTitle}
            </h2>
            <ol className="mt-10 grid gap-5 md:grid-cols-2">
              {h.steps.map((s, i) => (
                <li key={s.t} className="panel grid grid-cols-[auto_1fr] gap-x-4 p-5 sm:gap-x-5 sm:p-7">
                  <span aria-hidden className="grid size-11 place-items-center rounded-full bg-brand text-[18px] font-bold text-paper">
                    {i + 1}
                  </span>
                  <div>
                    <h3 className="h3 pt-2">{s.t}</h3>
                    <p className="mt-3 max-w-[56ch]">{s.d}</p>
                    <p className="small mt-3 font-mono text-[14px]">{s.fact(stats)}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="caso" aria-labelledby="caso-titulo" className="section">
          <div className="wrap">
            <h2 id="caso-titulo" className="h2 max-w-[26ch]">
              {h.caseTitle}
            </h2>
            <p className="lead mt-4 max-w-[60ch]">{h.caseLead}</p>
            <div className="mt-10 hidden grid-cols-[9rem_1fr_1fr_1fr] gap-6 px-6 pb-3 small font-semibold lg:grid">
              <span />
              <span />
              <span>{h.alone}</span>
              <span>{h.meko}</span>
            </div>
            <ol className="panel divide-y divide-line max-lg:mt-10">
              {rows.map((r) => (
                <li key={r.seq} className="grid gap-4 p-5 sm:p-6 lg:grid-cols-[9rem_1fr_1fr_1fr] lg:gap-6">
                  <div className="flex items-baseline gap-3 lg:flex-col lg:gap-1">
                    <span className="fig-2">{r.at}</span>
                    <span className="small font-mono text-[14px]">#{r.seq}</span>
                  </div>
                  <p className="font-medium">{r.what}</p>
                  <Outcome label={h.alone} tone={r.last ? "bad" : "plain"} icon={r.payout ? "money" : r.last ? "pass" : "eye"}>
                    {r.alone}
                  </Outcome>
                  <Outcome label={h.meko} tone={r.last ? "memo" : "plain"} icon={r.last ? "block" : "eye"}>
                    {r.meko}
                  </Outcome>
                </li>
              ))}
            </ol>
            <p className="mt-6 max-w-[64ch]">{h.caseFoot(money(c.aloneStolen))}</p>
          </div>
        </section>

        <section aria-labelledby="puntos-titulo" className="section">
          <div className="wrap">
            <h2 id="puntos-titulo" className="h2">
              {h.pointsTitle}
            </h2>
            <dl className="mt-10 grid gap-8 md:grid-cols-3">
              {h.points.map((p) => (
                <div key={p.p} className="panel p-5 sm:p-7">
                  <dt className="flex items-baseline gap-3">
                    <span className="fig-1">{p.p}</span>
                    <span className="font-semibold">{p.t}</span>
                  </dt>
                  <dd className="small mt-3">{p.d}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-3 font-semibold">
              <span className="inline-flex items-center gap-2 rounded-control bg-warn-soft px-3 py-2 text-warn">
                <TriangleAlert className="size-5" strokeWidth={SW} aria-hidden />3 = {h.diagram.actions[1]}
              </span>
              <span className="inline-flex items-center gap-2 rounded-control bg-brand px-3 py-2 text-paper">
                <Ban className="size-5" strokeWidth={SW} aria-hidden />4 = {h.diagram.actions[2]}
              </span>
            </p>
            <p className="small mt-4 max-w-[64ch]">{h.thresholds}</p>
          </div>
        </section>

        <section aria-labelledby="cta-titulo" className="section">
          <div className="wrap">
            <div className="grid overflow-hidden rounded-[28px] bg-paper shadow-(--shadow) lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
            <div className="flex flex-col items-start justify-center gap-6 p-6 sm:p-10 lg:p-14">
            <h2 id="cta-titulo" className="h2 max-w-[24ch]">
              {h.ctaTitle}
            </h2>
            <div className="flex flex-wrap gap-3">
              <Link href={CENTRO_PATH[lang]} className={buttonClass("primary")}>
                {DICT[lang].hero.cta}
                <ArrowRight className="size-5" strokeWidth={SW} aria-hidden />
              </Link>
              <Link href={`${home}#repeticion`} className={buttonClass("secondary")}>
                {h.cta}
              </Link>
            </div>
            <div>
              <p className="small max-w-[64ch]">{h.honesty}</p>
              <a href="https://github.com/ALFA117/contextcon-atacante" className="link small mt-1">
                {h.code}
              </a>
            </div>
            </div>
            <div className="max-lg:order-first max-lg:aspect-[4/3]">
              <Photo name="retrato" width={1024} height={1024} className="object-[64%_8%]" />
            </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

function Arrow({ label }: { label?: string }) {
  return (
    <div aria-hidden className="flex items-center justify-center gap-2 text-ink-2 max-lg:py-1 lg:flex-col">
      <ArrowDown className="size-5 lg:hidden" strokeWidth={SW} />
      <ArrowRight className="hidden size-5 lg:block" strokeWidth={SW} />
      {label && <span className="font-mono text-[13px]">{label}</span>}
    </div>
  );
}

/* Diagrama del recorrido: en escritorio va de izquierda a derecha; en celular, de arriba abajo. */
function Diagram({ h }: { h: (typeof HOW)["es"] }) {
  const t = h.diagram;
  const box = "panel flex flex-col gap-1 p-5";
  return (
    <figure className="mt-12">
      <figcaption className="sr-only">{t.label}</figcaption>
      <ol className="grid gap-2 lg:grid-cols-[1fr_auto_1.15fr_auto_1fr_auto_1fr_auto_1fr] lg:items-stretch lg:gap-3">
        <li className={box}>
          <span className="h3">{t.events}</span>
          <span className="small">{t.eventsSub}</span>
        </li>
        <Arrow />
        <li className={box}>
          <span className="h3">{t.watchers}</span>
          <ul className="mt-1 flex flex-col gap-1">
            {t.watcherNames.map((n) => (
              <li key={n} className="flex items-center gap-2 text-[15px]">
                <Eye className="size-4 shrink-0 text-ink-2" strokeWidth={SW} aria-hidden />
                {n}
              </li>
            ))}
          </ul>
          <span className="small mt-1">{t.watchersSub}</span>
        </li>
        <Arrow label={t.add} />
        <li className={`${box} border-ink bg-brand-soft text-on-soft`}>
          <Database className="size-6" strokeWidth={SW} aria-hidden />
          <span className="h3">{t.memory}</span>
          <span className="text-[15px]">{t.memorySub}</span>
        </li>
        <Arrow label={t.search} />
        <li className={box}>
          <Search className="size-6" strokeWidth={SW} aria-hidden />
          <span className="h3">{t.investigator}</span>
          <span className="small">{t.investigatorSub}</span>
        </li>
        <Arrow />
        <li className={box}>
          <span className="h3">{t.decision}</span>
          <ul className="mt-1 flex flex-col gap-1.5 text-[15px] font-semibold">
            <li className="flex items-center gap-2"><Check className="size-4" strokeWidth={SW} aria-hidden />{t.actions[0]}</li>
            <li className="flex items-center gap-2 text-warn"><TriangleAlert className="size-4" strokeWidth={SW} aria-hidden />{t.actions[1]}</li>
            <li className="flex items-center gap-2"><Ban className="size-4" strokeWidth={SW} aria-hidden />{t.actions[2]}</li>
          </ul>
        </li>
      </ol>
    </figure>
  );
}
