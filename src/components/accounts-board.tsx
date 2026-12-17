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
  idle: "border-current/25",
  probed: "border-bad",
  alert: "border-ink bg-warn text-ink",
  blocked: "border-ink bg-ok text-ink",
  drained: "border-ink bg-bad text-ink",
};

/* Las 50 cuentas de la corrida: se ve cuáles toca el atacante, cuáles se vacían y cuáles se salvan. */
export function AccountsBoard({ t, users, tiles, active, label }: { t: Dict; users: string[]; tiles: Map<string, Tile>; active: string | null; label: string }) {
  return (
    <ul aria-label={label} className="grid grid-cols-8 gap-1.5 sm:grid-cols-10">
      {users.map((u) => {
        const x = tiles.get(u) ?? { s: "idle" as const, amount: 0 };
        return (
          <li
            key={u}
            aria-label={`${u}: ${t.board[x.s]}${x.amount ? ` ${money(x.amount)}` : ""}`}
            className={`t-num relative flex aspect-square flex-col items-center justify-center rounded-[4px] border-2 text-[12px] font-bold leading-none transition-colors duration-150 ${LOOK[x.s]} ${active === u ? "outline-2 outline-offset-1 outline-current" : ""}`}
          >
            {x.s === "blocked" && <Lock className="mb-0.5 size-3.5 sm:size-4" strokeWidth={SW} aria-hidden />}
            {x.s === "alert" && <TriangleAlert className="mb-0.5 size-3.5 sm:size-4" strokeWidth={SW} aria-hidden />}
            {x.s === "drained" ? <span className="tracking-tight">{x.amount >= 1000 ? `$${+(x.amount / 1000).toFixed(1)}k` : `$${x.amount}`}</span> : <span className={x.s === "idle" ? "opacity-65" : ""}>{u.slice(2)}</span>}
          </li>
        );
      })}
    </ul>
  );
}
