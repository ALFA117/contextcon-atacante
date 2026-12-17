import type { ReactNode } from "react";
import { CircleDollarSign, Clock, EyeOff, ShieldCheck, TriangleAlert } from "lucide-react";
import { type Dict } from "@/lib/i18n";
import { money, type PanelData } from "./panel-data";
import { SW, type RunView } from "./panel-state";
import { Status } from "./ui";

type State = { text: string; tone: "ok" | "bad" | "warn" | "plain"; icon: ReactNode };

/* Cada ataque sobre las mismas 72 horas: se ve cuánto se reparte y en qué punto lo frena la memoria. */
export function Attacks({ t, data, iso, sha, cursor }: { t: Dict; data: PanelData; iso: RunView; sha: RunView; cursor: number }) {
  const t0 = Date.parse(data.events[0][1]);
  const span = Date.parse(data.events[data.events.length - 1][1]) - t0;
  const pct = (seq: number) => ((Date.parse(data.events[seq][1]) - t0) / span) * 100;
  const win = ((2 * 3600_000) / span) * 100;
  const icon = "size-[18px] shrink-0";
  const status = (v: RunView, a: PanelData["attacks"][number]): State => {
    if (cursor < a.firstSeq) return { text: t.attacks.notYet, tone: "plain", icon: <Clock className={icon} strokeWidth={SW} aria-hidden /> };
    const block = v.run.decisions.find((d) => d.action === "BLOCK" && data.events[d.seq][9] === a.id && d.seq <= cursor);
    const stolen = data.events.filter((e) => e[9] === a.id && e[3] === "payout" && e[0] <= cursor && !v.prevented.has(e[0])).reduce((s, e) => s + e[8], 0);
    if (stolen > 0) return { text: t.attacks.stole(money(stolen)), tone: "bad", icon: <CircleDollarSign className={icon} strokeWidth={SW} aria-hidden /> };
    if (block) return { text: t.attacks.stopped(block.seq), tone: "ok", icon: <ShieldCheck className={icon} strokeWidth={SW} aria-hidden /> };
    const alert = v.run.decisions.find((d) => data.events[d.seq][9] === a.id && d.seq <= cursor);
    if (alert) return { text: t.attacks.alert(alert.seq), tone: "warn", icon: <TriangleAlert className={icon} strokeWidth={SW} aria-hidden /> };
    return { text: t.attacks.unseen, tone: "plain", icon: <EyeOff className={icon} strokeWidth={SW} aria-hidden /> };
  };
  const cols = "lg:grid-cols-[300px_1fr_160px_190px] lg:items-center";
  return (
    <div>
      <div className={`small hidden gap-x-8 pb-3 lg:grid ${cols}`} aria-hidden>
        <span>{t.attacks.attack}</span>
        <span>{t.attacks.hours}</span>
        <span>{t.attacks.alone}</span>
        <span>{t.attacks.meko}</span>
      </div>
      <ul>
        {data.attacks.map((a) => {
          const evs = data.events.filter((e) => e[9] === a.id);
          const block = sha.run.decisions.find((d) => d.action === "BLOCK" && data.events[d.seq][9] === a.id);
          const results: [string, State][] = [
            [t.attacks.alone, status(iso, a)],
            [t.attacks.meko, status(sha, a)],
          ];
          return (
            <li key={a.id} className={`grid grid-cols-2 gap-x-3 gap-y-4 lg:gap-x-8 border-t border-line py-6 ${cols}`}>
              <div className="col-span-2 lg:col-span-1">
                <h3 className="h3">{t.names.attack[a.kind]}</h3>
                <p className="small mt-1">{t.names.attackDesc[a.kind] ?? a.description}</p>
              </div>
              <div className="relative col-span-2 h-12 lg:col-span-1" aria-hidden>
                <div className="absolute inset-x-0 top-1/2 h-px bg-line-strong" />
                <div className="absolute inset-y-1 rounded-[4px] bg-ink/12" style={{ left: `${Math.min(pct(a.firstSeq), 100 - win)}%`, width: `${win}%` }} />
                {evs.map((e) => (
                  <span key={e[0]} className={`absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-bad ring-2 ring-paper transition-opacity ${e[0] > cursor ? "opacity-25" : ""}`} style={{ left: `${pct(e[0])}%` }} />
                ))}
                {block && <span className={`absolute inset-y-0 w-1 -translate-x-1/2 rounded-full bg-brand ring-2 ring-paper ${block.seq > cursor ? "opacity-25" : ""}`} style={{ left: `${pct(block.seq)}%` }} />}
              </div>
              {results.map(([label, s]) => (
                <div key={label}>
                  <p className="small lg:sr-only">{label}</p>
                  <Status tone={s.tone} icon={s.icon}>
                    {s.text}
                  </Status>
                </div>
              ))}
            </li>
          );
        })}
      </ul>
      <ul className="small flex flex-wrap gap-x-8 gap-y-2 border-t border-line pt-5">
        <li className="flex items-center gap-2.5">
          <span className="size-2.5 rounded-full bg-bad" aria-hidden /> {t.attacks.legendEvent}
        </li>
        <li className="flex items-center gap-2.5">
          <span className="h-4 w-1 rounded-full bg-brand" aria-hidden /> {t.attacks.legendBlock}
        </li>
        <li className="flex items-center gap-2.5">
          <span className="h-4 w-5 rounded-[4px] bg-ink/12" aria-hidden /> {t.attacks.legendWindow}
        </li>
      </ul>
    </div>
  );
}
