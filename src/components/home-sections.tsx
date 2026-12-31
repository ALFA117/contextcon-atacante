import Link from "next/link";
import { ArrowRight, Check, ChevronDown, ShieldCheck, Smartphone } from "lucide-react";
import { WINDOW_MS } from "@/lib/agents/constants";
import { money } from "@/lib/format";
import { HOME } from "@/lib/home-i18n";
import { HOW } from "@/lib/how-i18n";
import { DICT, type Lang } from "@/lib/i18n";
import { farmCase } from "@/lib/run-data";
import budget from "../../results/context-budget.json";
import evidence from "../../results/meko-evidence-2026-12-29.json";
import recall from "../../results/recall-seed42.json";
import before from "../../results/robustness-101-300.json";
import week2 from "../../results/week2-seed7-meko.json";
import { CopyCommands } from "./copy-commands";
import { Outcome } from "./outcome";
import { Photo } from "./scene-image";
import type { PanelData } from "./panel-data";

const SW = 2;
const REPO = "https://github.com/ALFA117/contextcon-atacante";
const hours = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 3_600_000;

/* Por qué es difícil: cuatro pistas con su dato real y un dibujo pequeño de cada una. */
export function HardSection({ lang, d }: { lang: Lang; d: PanelData }) {
  const t = HOME[lang].hard;
  const names = DICT[lang].names.event;
  const ev = d.events;
  const fmt = (n: number) => n.toLocaleString(DICT[lang].locale, { maximumFractionDigits: 1 });
  // Campaña lenta: del primer intento al retiro.
  const slow = d.attacks.find((a) => a.kind === "low_and_slow")!;
  const slowEvs = ev.filter((e) => e[9] === slow.id);
  const t0 = Date.parse(ev[0][1]);
  const span = Date.parse(ev[ev.length - 1][1]) - t0;
  const pct = (iso: string) => ((Date.parse(iso) - t0) / span) * 100;
  const win = (WINDOW_MS / span) * 100;
  const slowHours = fmt(hours(ev[slow.firstSeq][1], ev[slow.damageSeq!][1]));
  // Granja: las cuentas a las que entró el mismo aparato.
  const farm = d.attacks.find((a) => a.kind === "device_farm")!;
  const farmDevice = ev.find((e) => e[9] === farm.id)![7];
  const farmUsers = [...new Set(ev.filter((e) => e[9] === farm.id && e[7] === farmDevice).map((e) => e[2]))];
  // Phishing: los pasos del ladrón, que por separado parecen normales.
  const ato = d.attacks.find((a) => a.kind === "full_ato")!;
  const atoEvs = ev.filter((e) => e[9] === ato.id);
  const atoTake = atoEvs.filter((e) => e[3] === "payout").reduce((s, e) => s + e[8], 0);
  // El viajero legítimo que el generador manda a Madrid.
  const abroad = ev.filter((e) => e[9] === null && e[4] === "Madrid" && e[3] === "login_ok");
  const traveler = abroad[0]?.[2];
  const travelerAlerts = d.shared.decisions.filter((x) => ev[x.seq][2] === traveler).length;

  const card = "panel flex flex-col gap-4 p-5 sm:p-7";
  return (
    <section id="dificil" aria-labelledby="dificil-titulo" className="section">
      <div className="wrap">
        <h2 id="dificil-titulo" className="h2">
          {t.title}
        </h2>
        <p className="lead mt-4 max-w-[60ch]">{t.lead}</p>
        <ul className="mt-10 grid gap-5 lg:grid-cols-12">
          {/* Una esfera roja entre muchas iguales: el atacante entre las cuentas. Debajo, la cifra del mundo real. */}
          <li className="panel flex flex-col overflow-hidden lg:col-span-5 lg:row-span-2">
            <div className="aspect-[4/3] min-h-0 flex-1 overflow-hidden lg:aspect-auto">
              <Photo name="cuentas" width={1344} height={708} />
            </div>
            <div className="p-5 pb-2 sm:p-7 sm:pb-3">
              <p>{t.real.d}</p>
              <a className="link small" href={t.real.url}>
                {t.real.source}
              </a>
            </div>
          </li>
          <li className={`${card} lg:col-span-7`}>
            <h3 className="h3">{t.time.t}</h3>
            <div className="relative h-12" role="img" aria-label={t.time.aria(slowEvs.length)}>
              <div className="absolute inset-x-0 top-1/2 h-px bg-line-strong" />
              <div className="absolute inset-y-1 rounded-[4px] bg-ink/12" style={{ left: `${pct(ev[slow.firstSeq][1])}%`, width: `${win}%` }} />
              {slowEvs.map((e) => (
                <span key={e[0]} className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-bad ring-2 ring-paper" style={{ left: `${pct(e[1])}%` }} />
              ))}
            </div>
            <p className="small -mt-2 flex items-center gap-2.5">
              <span className="h-4 w-5 rounded-[4px] bg-ink/12" aria-hidden /> {DICT[lang].attacks.legendWindow}
            </p>
            <p>{t.time.d(slowHours)}</p>
          </li>
          <li className={`${card} lg:col-span-7`}>
            <h3 className="h3">{t.accounts.t}</h3>
            {/* Texto real, no imagen: el lector lee el aparato y la lista de cuentas que se ven. */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 inline-flex items-center gap-1.5 rounded-control bg-bad-soft px-2.5 py-1.5 font-mono text-[14px] text-bad">
                <Smartphone className="size-4" strokeWidth={SW} aria-hidden />
                {farmDevice}
              </span>
              <ul aria-label={t.accounts.aria(farmUsers.length)} className="flex flex-wrap gap-2">
                {farmUsers.map((u) => (
                  <li key={u} className="rounded-control border border-line px-2 py-1 font-mono text-[14px] text-ink-2">
                    {u}
                  </li>
                ))}
              </ul>
            </div>
            <p>{t.accounts.d(farmUsers.length)}</p>
          </li>
          <li className={`${card} lg:col-span-7`}>
            <h3 className="h3">{t.normal.t}</h3>
            <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-2 text-[15px]">
              {atoEvs.map((e, i) => (
                <li key={e[0]} className="flex items-center gap-1.5">
                  <span className="inline-flex items-center gap-1.5 rounded-control bg-surface px-2.5 py-1.5">
                    <Check className="size-4 text-ink-2" strokeWidth={SW} aria-hidden />
                    {names[e[3]]}
                  </span>
                  {i < atoEvs.length - 1 && <ArrowRight className="size-4 text-ink-2" strokeWidth={SW} aria-hidden />}
                </li>
              ))}
            </ol>
            <p>{t.normal.d(money(atoTake))}</p>
          </li>
          {traveler && (
            <li className="flex flex-col gap-4 rounded-panel bg-brand-soft p-5 text-on-soft sm:p-7 lg:col-span-5">
              <h3 className="h3">{t.honest.t}</h3>
              <p className="flex flex-wrap items-center gap-x-3 gap-y-2 font-semibold">
                <span className="rounded-control bg-on-soft/10 px-2.5 py-1.5">
                  {t.honest.who} ({traveler})
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-control bg-on-soft px-2.5 py-1.5 text-brand-soft">
                  <ShieldCheck className="size-4" strokeWidth={SW} aria-hidden />
                  {travelerAlerts === 0 ? t.honest.alerts : travelerAlerts}
                </span>
              </p>
              <p>{t.honest.d(abroad.length)}</p>
            </li>
          )}
        </ul>
        <p className="h3 mt-10 max-w-[48ch]">{t.close(budget.flow.csv.tokens.toLocaleString("en-US"))}</p>
      </div>
    </section>
  );
}

/* El caso de la granja en cuatro momentos; el detalle se queda en «Cómo funciona». */
export function FarmSection({ lang, d }: { lang: Lang; d: PanelData }) {
  const t = HOME[lang].farm;
  const h = HOW[lang];
  const c = farmCase(d);
  const time = (iso: string) => h.time(new Date(iso));
  const moments = [
    ...c.logins.map((e, i) => ({ at: time(e[1]), seq: e[0], what: h.loginWhat(i, e[2], e[4], e[7]), alone: h.logins[i].alone, meko: h.logins[i].meko, last: i === c.logins.length - 1, payout: false })),
    { at: time(c.payout[1]), seq: c.payout[0], what: h.payout.what(c.payout[2], money(c.payout[8])), alone: h.payout.alone(money(c.payout[8])), meko: h.payout.meko, last: true, payout: true },
  ];
  return (
    <section id="caso" aria-labelledby="caso-home-titulo" className="section">
      <div className="wrap">
        <h2 id="caso-home-titulo" className="h2 max-w-[26ch]">
          {t.title}
        </h2>
        <p className="lead mt-4 max-w-[60ch]">{t.lead(c.logins.length, Math.ceil(hours(c.logins[0][1], c.logins[c.logins.length - 1][1])))}</p>
        <ol className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          {moments.map((m) => (
            <li key={m.seq} className="panel flex flex-col gap-4 p-5 sm:p-6">
              <p className="flex items-baseline justify-between gap-3">
                <span className="text-[1.75rem] font-bold leading-tight tracking-[-0.03em]">{m.at}</span>
                <span className="small font-mono text-[14px]">#{m.seq}</span>
              </p>
              <p className="font-medium">{m.what}</p>
              <div className="mt-auto flex flex-col gap-3">
                {m.alone === m.meko ? (
                  <Outcome showLabel label={t.both} tone="plain" icon="eye">
                    {m.alone}
                  </Outcome>
                ) : (
                  <>
                    <Outcome showLabel label={h.alone} tone={m.last ? "bad" : "plain"} icon={m.payout ? "money" : m.last ? "pass" : "eye"}>
                      {m.alone}
                    </Outcome>
                    <Outcome showLabel label={h.meko} tone={m.last ? "memo" : "plain"} icon={m.last ? "block" : "eye"}>
                      {m.meko}
                    </Outcome>
                  </>
                )}
              </div>
            </li>
          ))}
        </ol>
        <Link href={`${h.path}#caso`} className="link mt-6 gap-1.5">
          {t.more}
          <ArrowRight className="size-4" strokeWidth={SW} aria-hidden />
        </Link>
      </div>
    </section>
  );
}

/** Las búsquedas que Meko marcó con calidad baja y que, al repetirlas después del arreglo, salieron altas. */
const FIXED = evidence.datapacks.patterns.shortfalls.add_context.data.responses.flatMap((r) => r.searches).flatMap((s) => (s.band === "low" && s.latest_run?.band === "high" ? [s.latest_run.best_score.toFixed(2)] : []));

/* Así usamos Meko: el recorrido, la cifra de contexto y las siete partes con su evidencia. */
export function MekoSection({ lang, d }: { lang: Lang; d: PanelData }) {
  const t = HOME[lang].meko;
  const x = d.explainTotals;
  const m = d.shared.metrics;
  const p = t.parts;
  const parts = [
    { k: "memory", t: p.memory.t, n: p.memory.n(m.memoryWrites), d: p.memory.d(d.events.length.toLocaleString("en-US"), m.memoryReads), wash: true, span: "sm:col-span-2" },
    { k: "kb", t: p.kb.t, n: p.kb.n(x?.kbSearches ?? 0), d: p.kb.d },
    { k: "traces", t: p.traces.t, n: p.traces.n(x?.traces ?? 0), d: p.traces.d },
    { k: "artifacts", t: p.artifacts.t, n: p.artifacts.n(x?.artifacts ?? 0), d: p.artifacts.d },
    { k: "packs", t: p.packs.t, n: p.packs.n(), d: p.packs.d },
    { k: "collective", t: p.collective.t, n: p.collective.n(week2.playbook.patterns), d: p.collective.d, wash: true },
    { k: "learning", t: p.learning.t, n: p.learning.n(FIXED.length), d: p.learning.d(FIXED), span: "lg:col-span-2", link: { href: `${REPO}/blob/main/results/meko-evidence-2026-12-29.json`, text: p.learning.link } },
  ];
  const all = budget.flow.csv.tokens.toLocaleString("en-US");
  const mean = budget.recall.explained.local.meanTokens;
  return (
    <section id="meko" aria-labelledby="meko-titulo" className="section">
      <div className="wrap">
        <h2 id="meko-titulo" className="h2">
          {t.title}
        </h2>
        <p className="lead mt-4 max-w-[62ch]">{t.lead}</p>
        <div className="mt-10 grid gap-5 lg:grid-cols-12">
          <div className="panel aspect-[4/3] overflow-hidden lg:col-span-5 lg:aspect-auto">
            <Photo name="red" width={1024} height={1024} />
          </div>
          <div className="panel flex flex-col justify-between gap-8 p-5 sm:p-8 lg:col-span-7">
            <ol aria-label={t.flowLabel} className="flex flex-wrap items-center gap-x-1.5 gap-y-2">
              {t.flow.map((s, i) => (
                <li key={s} className="flex items-center gap-1.5">
                  <span className={`rounded-control px-3 py-2 font-semibold ${i === 1 || i === 5 ? "bg-brand-soft text-on-soft" : "bg-surface"}`}>{s}</span>
                  {i < t.flow.length - 1 && <ArrowRight className="size-4 text-ink-2" strokeWidth={SW} aria-hidden />}
                </li>
              ))}
            </ol>
            <div>
              <p className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[clamp(2.75rem,6vw,5rem)] font-extrabold max-[359px]:gap-x-2.5 max-[359px]:text-[2.25rem] leading-none tracking-[-0.045em]">
                <span className="text-ink-2">{all}</span>
                <ArrowRight className="size-9 shrink-0 text-ink-2" strokeWidth={SW} aria-hidden />
                <span className="memo ml-0!">{mean}</span>
              </p>
              <p className="small mt-5 max-w-[60ch]">
                {t.tokensCaption(budget.recall.explained.decisions, budget.recall.explained.meko.meanSignals, budget.recall.explained.local.meanSignals)}
              </p>
            </div>
          </div>
          {/* Siete recuadros sin dejar hueco: en 2 columnas uno va doble; en 3 columnas, dos. */}
          <dl className="grid gap-5 sm:grid-cols-2 lg:col-span-12 lg:grid-cols-3">
            {parts.map((c) => (
              <div key={c.k} className={`flex flex-col gap-2 rounded-panel p-5 sm:p-6 ${c.span ?? ""} ${c.wash ? "bg-brand-soft text-on-soft" : "bg-paper shadow-(--shadow)"}`}>
                <dt className="font-semibold">{c.t}</dt>
                <dd className="text-[1.875rem] font-bold leading-tight tracking-[-0.03em]">{c.n}</dd>
                <dd className={c.wash ? "text-[15px] leading-[1.45]" : "small"}>{c.d}</dd>
                {c.link && (
                  <dd>
                    <a className="link small" href={c.link.href}>
                      {c.link.text}
                    </a>
                  </dd>
                )}
              </div>
            ))}
          </dl>
        </div>
        <h3 className="h3 mt-12">{t.novelTitle}</h3>
        <dl className="mt-4 grid gap-5 md:grid-cols-[7fr_5fr]">
          {[
            // 5.2 y 2.6: README, «Las reglas culpaban a la víctima» (semillas 101 a 300, antes y después de esa regla). El último es el de las reglas actuales, ya con el arreglo de la regla de una hora.
            { t: t.victim.t, d: t.victim.d("5.2", "2.6", before.summary.shared.falseAlerts.toFixed(1)) },
            { t: t.measured.t, d: t.measured.d(recall.memoryHits.meko, recall.memoryHits.local) },
          ].map((i) => (
            <div key={i.t} className="rounded-panel bg-paper p-5 shadow-(--shadow) sm:p-6">
              <dt className="font-semibold">{i.t}</dt>
              <dd className="mt-1">{i.d}</dd>
            </div>
          ))}
        </dl>
        <details className="group mt-8 max-w-[76ch]">
          {/* .link quita el triángulo nativo: la flecha avisa que se despliega. */}
          <summary className="link cursor-pointer gap-1.5 [&::-webkit-details-marker]:hidden">
            {t.dev}
            <ChevronDown className="size-4 transition-transform group-open:rotate-180" strokeWidth={SW} aria-hidden />
          </summary>
          <p className="small mt-2 break-words">{t.devText(d.source.conversationId ?? "", d.source.datapackId ?? "")}</p>
        </details>
      </div>
    </section>
  );
}

const COMMANDS = ["git clone https://github.com/ALFA117/contextcon-atacante", "cd contextcon-atacante", "pnpm install", "pnpm test", "pnpm run:compare 42", "pnpm run:context"];

/* Revísalo tú mismo: los comandos sin llaves y dónde leer el resto. */
export function CheckSection({ lang, reports }: { lang: Lang; reports: number }) {
  const t = HOME[lang].check;
  const readme = lang === "es" ? `${REPO}/blob/main/README.es.md` : `${REPO}#readme`;
  return (
    <section id="revisa" aria-labelledby="revisa-titulo" className="section">
      <div className="wrap">
        <div className="panel grid grid-cols-1 overflow-hidden lg:grid-cols-2 xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <div className="min-w-0 p-5 sm:p-8 xl:p-12">
            <h2 id="revisa-titulo" className="h2">
              {t.title}
            </h2>
            <p className="lead mt-4 max-w-[52ch]">{t.lead(reports)}</p>
            <CopyCommands commands={COMMANDS} copy={t.copy} copied={t.copied} failed={t.failed} />
            <p className="mt-6 flex flex-wrap gap-x-8">
              <a className="link" href={readme}>
                {t.readme}
              </a>
              <a className="link" href={`${REPO}/blob/main/docs/decision-walkthroughs.md`}>
                {t.walk}
              </a>
            </p>
          </div>
          <div className="max-lg:order-first max-lg:aspect-[4/3]">
            <Photo name="retrato" width={1024} height={1024} className="object-[64%_8%]" />
          </div>
        </div>
      </div>
    </section>
  );
}
