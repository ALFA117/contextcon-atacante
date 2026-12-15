import { type ReactNode } from "react";
import { CircleDollarSign, Clock, EyeOff, ShieldCheck, TriangleAlert } from "lucide-react";
import { type Dict } from "@/lib/i18n";
import { money, type PanelData } from "./panel-data";
import { SW, type RunView } from "./panel-state";
import { Badge } from "./ui";

type Status = { text: string; tone: "ok" | "bad" | "warn" | "plain"; icon: ReactNode };

export function Attacks({ t, data, iso, sha, cursor }: { t: Dict; data: PanelData; iso: RunView; sha: RunView; cursor: number }) {
  const status = (v: RunView, a: PanelData["attacks"][number]): Status => {
    if (cursor < a.firstSeq) return { text: t.attacks.notYet, tone: "plain", icon: <Clock className="size-3.5" strokeWidth={SW} aria-hidden /> };
    const block = v.run.decisions.find((d) => d.action === "BLOCK" && data.events[d.seq][9] === a.id && d.seq <= cursor);
    const stolen = data.events.filter((e) => e[9] === a.id && e[3] === "payout" && e[0] <= cursor && !v.prevented.has(e[0])).reduce((s, e) => s + e[8], 0);
    if (stolen > 0) return { text: t.attacks.stole(money(stolen)), tone: "bad", icon: <CircleDollarSign className="size-3.5" strokeWidth={SW} aria-hidden /> };
    if (block) return { text: t.attacks.stopped(block.seq), tone: "ok", icon: <ShieldCheck className="size-3.5" strokeWidth={SW} aria-hidden /> };
    const alert = v.run.decisions.find((d) => data.events[d.seq][9] === a.id && d.seq <= cursor);
    if (alert) return { text: t.attacks.alert(alert.seq), tone: "warn", icon: <TriangleAlert className="size-3.5" strokeWidth={SW} aria-hidden /> };
    return { text: t.attacks.unseen, tone: "plain", icon: <EyeOff className="size-3.5" strokeWidth={SW} aria-hidden /> };
  };
  return (
    <ul className="flex flex-col gap-3">
      {data.attacks.map((a) => {
        const x = status(iso, a);
        const y = status(sha, a);
        return (
          <li key={a.id} className="brut-sm grid gap-3 bg-paper p-3 sm:grid-cols-[1fr_auto] sm:items-center">
            <div className="min-w-0">
              <p className="font-extrabold">{t.names.attack[a.kind]}</p>
              <p className="text-[14px] text-ink-2">{t.names.attackDesc[a.kind] ?? a.description}</p>
            </div>
            <dl className="grid grid-cols-2 gap-2 sm:w-[300px]">
              <div className="flex flex-col gap-1">
                <dt className="t-tag">{t.attacks.alone}</dt>
                <dd>
                  <Badge tone={x.tone} icon={x.icon}>
                    {x.text}
                  </Badge>
                </dd>
              </div>
              <div className="flex flex-col gap-1">
                <dt className="t-tag">{t.attacks.meko}</dt>
                <dd>
                  <Badge tone={y.tone} icon={y.icon}>
                    {y.text}
                  </Badge>
                </dd>
              </div>
            </dl>
          </li>
        );
      })}
    </ul>
  );
}
