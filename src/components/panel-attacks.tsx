import type { ReactNode } from "react";
import { CircleDollarSign, Clock, EyeOff, ShieldCheck, TriangleAlert } from "lucide-react";
import { type Dict } from "@/lib/i18n";
import { money, type PanelData } from "./panel-data";
import { SW, type RunView } from "./panel-state";
import { Badge } from "./ui";

type Status = { text: string; tone: "ok" | "bad" | "warn" | "plain"; icon: ReactNode };

/* Cada ataque sobre las mismas 72 horas: se ve cuánto se reparte y en qué punto lo frena la memoria. */
export function Attacks({ t, data, iso, sha, cursor }: { t: Dict; data: PanelData; iso: RunView; sha: RunView; cursor: number }) {
  const t0 = Date.parse(data.events[0][1]);
  const span = Date.parse(data.events[data.events.length - 1][1]) - t0;
  const pct = (seq: number) => ((Date.parse(data.events[seq][1]) - t0) / span) * 100;
  const win = ((2 * 3600_000) / span) * 100;
  const icon = "size-4";
  const status = (v: RunView, a: PanelData["attacks"][number]): Status => {
    if (cursor < a.firstSeq) return { text: t.attacks.notYet, tone: "plain", icon: <Clock className={icon} strokeWidth={SW} aria-hidden /> };
    const block = v.run.decisions.find((d) => d.action === "BLOCK" && data.events[d.seq][9] === a.id && d.seq <= cursor);
    const stolen = data.events.filter((e) => e[9] === a.id && e[3] === "payout" && e[0] <= cursor && !v.prevented.has(e[0])).reduce((s, e) => s + e[8], 0);
    if (stolen > 0) return { text: t.attacks.stole(money(stolen)), tone: "bad", icon: <CircleDollarSign className={icon} strokeWidth={SW} aria-hidden /> };
    if (block) return { text: t.attacks.stopped(block.seq), tone: "ok", icon: <ShieldCheck className={icon} strokeWidth={SW} aria-hidden /> };
    const alert = v.run.decisions.find((d) => data.events[d.seq][9] === a.id && d.seq <= cursor);
    if (alert) return { text: t.attacks.alert(alert.seq), tone: "warn", icon: <TriangleAlert className={icon} strokeWidth={SW} aria-hidden /> };
    return { text: t.attacks.unseen, tone: "plain", icon: <EyeOff className={icon} strokeWidth={SW} aria-hidden /> };
  };
  return (
    <div>
      <ul>
        {data.attacks.map((a) => {
          const evs = data.events.filter((e) => e[9] === a.id);
          const block = sha.run.decisions.find((d) => d.action === "BLOCK" && data.events[d.seq][9] === a.id);
          const x = status(iso, a);
          const y = status(sha, a);
          return (
            <li key={a.id} className="grid gap-x-8 gap-y-3 border-t-[3px] border-ink py-5 lg:grid-cols-[290px_1fr_auto] lg:items-center">
              <div>
                <h3 className="t-title text-xl">{t.names.attack[a.kind]}</h3>
                <p className="text-[15px] text-ink-2">{t.names.attackDesc[a.kind] ?? a.description}</p>
              </div>
              <div className="relative h-14" aria-hidden>
                <div className="absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 bg-ink/15" />
                {block && <div className="absolute inset-y-1 right-0 bg-ok-soft" style={{ left: `${pct(block.seq)}%` }} />}
                <div className="absolute inset-y-1 rounded-sm border-2 border-dashed border-ink" style={{ left: `${Math.min(pct(a.firstSeq), 100 - win)}%`, width: `${win}%` }} />
                {evs.map((e) => (
                  <span
                    key={e[0]}
                    className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rotate-45 border-[1.5px] border-ink transition-opacity ${e[3] === "payout" ? "size-4 bg-ink" : "size-3 bg-bad"} ${e[0] > cursor ? "opacity-25" : ""}`}
                    style={{ left: `${pct(e[0])}%` }}
                  />
                ))}
                {block && (
                  <span className={`absolute inset-y-0 w-[7px] -translate-x-1/2 border-2 border-ink bg-ok ${block.seq > cursor ? "opacity-25" : ""}`} style={{ left: `${pct(block.seq)}%` }} />
                )}
              </div>
              <dl className="grid grid-cols-2 gap-4 lg:w-[310px]">
                {[
                  [t.attacks.alone, x],
                  [t.attacks.meko, y],
                ].map(([label, s]) => (
                  <div key={label as string} className="flex flex-col items-start gap-1">
                    <dt className="text-[14px]">{label as string}</dt>
                    <dd>
                      <Badge tone={(s as Status).tone} icon={(s as Status).icon}>
                        {(s as Status).text}
                      </Badge>
                    </dd>
                  </div>
                ))}
              </dl>
            </li>
          );
        })}
      </ul>
      <ul className="flex flex-wrap gap-x-6 gap-y-2 border-t-[3px] border-ink pt-4 text-[14px]">
        <li className="flex items-center gap-2">
          <span className="size-3 rotate-45 border-[1.5px] border-ink bg-bad" aria-hidden /> {t.attacks.legendEvent}
        </li>
        <li className="flex items-center gap-2">
          <span className="size-3 rotate-45 bg-ink" aria-hidden /> {t.attacks.legendPayout}
        </li>
        <li className="flex items-center gap-2">
          <span className="h-4 w-[7px] border-2 border-ink bg-ok" aria-hidden /> {t.attacks.legendBlock}
        </li>
        <li className="flex items-center gap-2">
          <span className="h-4 w-6 rounded-sm border-2 border-dashed border-ink" aria-hidden /> {t.attacks.legendWindow}
        </li>
      </ul>
    </div>
  );
}
