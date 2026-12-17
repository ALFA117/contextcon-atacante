import { Lock, TriangleAlert } from "lucide-react";
import type { Dict } from "@/lib/i18n";
import { money, type Ev } from "./panel-data";
import { SW, type RunView } from "./panel-state";

type Tile = { s: "idle" | "probed" | "alert" | "blocked" | "drained"; amount: number };

/** Estado de cada cuenta hasta el evento actual. */
export function accountsAt(events: Ev[], v: RunView, cursor: number): Map<string, Tile> {
  const out = new Map<string, Tile>();
  for (let i = 0; i <= cursor && i < events.length; i++) {
    const e = events[i];
    const cur = out.get(e[2]) ?? { s: "idle", amount: 0 };
    const d = v.bySeq.get(e[0]);
    if (e[3] === "payout" && e[9] && !v.prevented.has(e[0])) out.set(e[2], { s: "drained", amount: cur.amount + e[8] });
    else if (cur.s === "drained") continue;
    else if (d?.action === "BLOCK") out.set(e[2], { s: "blocked", amount: 0 });
    else if (cur.s === "blocked") continue;
    else if (d?.action === "ALERT") out.set(e[2], { s: "alert", amount: 0 });
    else if (cur.s === "idle" && e[9]) out.set(e[2], { s: "probed", amount: 0 });
  }
  return out;
}

const LOOK: Record<Tile["s"], string> = {
  idle: "bg-surface",
  probed: "bg-surface after:size-2 after:rounded-full after:bg-bad after:content-[''] sm:after:size-2.5",
  alert: "bg-warn-soft text-warn ring-1 ring-inset ring-warn",
  blocked: "bg-brand text-paper",
  drained: "bg-bad text-paper",
};

export function Swatch({ s }: { s: Tile["s"] }) {
  return <span aria-hidden className={`flex size-5 items-center justify-center rounded-[4px] ${LOOK[s]}`} />;
}

/* Las 50 cuentas de la corrida: se ve cuáles toca el atacante, cuáles se vacían y cuáles se salvan. */
export function AccountsBoard({ t, users, tiles, active, label }: { t: Dict; users: string[]; tiles: Map<string, Tile>; active: string | null; label: string }) {
  return (
    <ul aria-label={label} className="grid grid-cols-10 gap-1 sm:gap-1.5">
      {users.map((u) => {
        const x = tiles.get(u) ?? { s: "idle" as const, amount: 0 };
        const text = `${u}: ${t.board[x.s]}${x.amount ? ` ${money(x.amount)}` : ""}`;
        return (
          <li
            key={u}
            aria-label={text}
            title={text}
            className={`flex aspect-square items-center justify-center rounded-[5px] text-[12px] font-semibold leading-none tracking-tight transition-colors duration-150 sm:text-[14px] ${LOOK[x.s]} ${active === u ? "outline-2 outline-offset-1 outline-ink" : ""}`}
          >
            {x.s === "blocked" && <Lock className="size-3.5 sm:size-[18px]" strokeWidth={SW} aria-hidden />}
            {x.s === "alert" && <TriangleAlert className="size-3.5 sm:size-[18px]" strokeWidth={SW} aria-hidden />}
            {x.s === "drained" && <span>$<span className="max-sm:hidden">{Math.round(x.amount / 1000)}k</span></span>}
          </li>
        );
      })}
    </ul>
  );
}
