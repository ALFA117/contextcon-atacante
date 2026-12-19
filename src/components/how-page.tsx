import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ArrowDown, ArrowRight, Ban, Check, Database, Eye, Search, TriangleAlert } from "lucide-react";
import Link from "next/link";
import type { PanelData } from "@/components/panel-data";
import { SiteNav } from "@/components/site-nav";
import { buttonClass } from "@/components/button-class";
import { HOW, type HowStats } from "@/lib/how-i18n";
import { DICT, type Lang } from "@/lib/i18n";

const SW = 2;
const money = (n: number) => `$${n.toLocaleString("en-US")}`;

// Todo sale de la corrida publicada (semilla 42 en Meko), leída al compilar.
async function load() {
  "use cache";
  return JSON.parse(await readFile(join(process.cwd(), "public/panel-data.json"), "utf8")) as PanelData;
}

/* El caso de la granja: las entradas del aparato hasta el bloqueo y el retiro que se evitó. */
function farmCase(d: PanelData) {
  const block = d.shared.decisions.find((x) => x.action === "BLOCK" && x.reasons.some((r) => r.kind === "device_farm"))!;
  const blocked = d.events[block.seq];
  const device = blocked[7];
  const logins = d.events.filter((e) => e[7] === device && e[3] === "login_ok" && e[0] <= block.seq);
  const payout = d.events.find((e) => e[0] > block.seq && e[2] === blocked[2] && e[3] === "payout")!;
  const attack = blocked[9];
  const prevented = new Set(d.isolated.prevented);
  const aloneStolen = d.events.filter((e) => e[9] === attack && e[3] === "payout" && !prevented.has(e[0])).reduce((a, e) => a + e[8], 0);
  return { device, logins, payout, aloneStolen };
}

export async function HowPage({ lang }: { lang: Lang }) {
  const h = HOW[lang];
  const d = await load();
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
        <section aria-labelledby="como-titulo" className="wrap pt-12 pb-16 lg:pt-20 lg:pb-24">
          <h1 id="como-titulo" className="h1 max-w-[20ch]">
            {h.h1}
          </h1>
          <p className="lead mt-5 max-w-[56ch]">{h.lead}</p>
          <Diagram h={h} />
        </section>

        <section aria-labelledby="pasos-titulo" className="section border-t border-line">
          <div className="wrap">
            <h2 id="pasos-titulo" className="h2">
              {h.stepsTitle}
            </h2>
            <ol className="mt-12 grid gap-x-16 gap-y-12 md:grid-cols-2">
              {h.steps.map((s, i) => (
                <li key={s.t} className="grid grid-cols-[auto_1fr] gap-x-5">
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

        <section aria-labelledby="caso-titulo" className="section bg-surface">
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
                <div key={p.p} className="border-t-2 border-ink pt-5">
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

        <section aria-labelledby="cta-titulo" className="section border-t border-line bg-brand-wash">
          <div className="wrap flex flex-col items-start gap-6">
            <h2 id="cta-titulo" className="h2 max-w-[24ch]">
              {h.ctaTitle}
            </h2>
            <div className="flex flex-wrap gap-3">
              <Link href={`${home}#repeticion`} className={buttonClass("primary")}>
                {h.cta}
                <ArrowRight className="size-5" strokeWidth={SW} aria-hidden />
              </Link>
              <a href="https://github.com/ALFA117/contextcon-atacante" className={buttonClass("secondary")}>
                {h.code}
              </a>
            </div>
            <p className="small max-w-[64ch]">{h.honesty}</p>
          </div>
        </section>
      </main>
    </div>
  );
}

function Outcome({ label, tone, icon, children }: { label: string; tone: "plain" | "bad" | "memo"; icon: "eye" | "pass" | "money" | "block"; children: React.ReactNode }) {
  const Icon = { eye: Eye, pass: Check, money: TriangleAlert, block: Ban }[icon];
  const box = { plain: "", bad: "bg-bad-soft text-bad", memo: "bg-brand-soft text-on-soft" }[tone];
  return (
    <div className={`flex flex-col gap-1 ${tone === "plain" ? "" : `rounded-control px-3 py-2 ${box}`}`}>
      <span className="small font-semibold lg:sr-only" style={tone === "plain" ? undefined : { color: "inherit" }}>
        {label}
      </span>
      <span className="flex gap-2">
        <Icon className="mt-[3px] size-5 shrink-0" strokeWidth={SW} aria-hidden />
        <span className={tone === "plain" ? "" : "font-semibold"}>{children}</span>
      </span>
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
