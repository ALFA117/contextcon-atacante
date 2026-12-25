import type { Dict } from "@/lib/i18n";
import type { PanelData, PanelDecision } from "./panel-data";

const X = { subnet: 90, ip: 290, device: 480, user: 640 };
const W = 720;
const Y = 78; // renglón del evento
const GAP = 30;

/* Una decisión a la vez: arriba, los datos del evento; con línea punteada, las otras cuentas que la memoria le recordó. */
export function SignalGraph({ t, data, d }: { t: Dict["graph"]; data: PanelData; d: PanelDecision }) {
  const e = data.events[d.seq];
  const net = e[6].split(".").slice(0, 3).join(".");
  // Solo señales que ya estaban en la memoria cuando se decidió.
  const others = (signal: string, entity: string) => [
    ...new Set(
      data.shared.signals
        .filter(([seq, kind, , , ents]) => seq <= d.seq && kind === signal && ents.includes(entity))
        .flatMap((s) => s[4].filter((x) => x.startsWith("user:")).map((x) => x.slice(5)))
        .filter((u) => u !== e[2]),
    ),
  ];
  const links = [
    ...(d.reasons.some((r) => r.kind === "device_farm") ? others("new_device", `device:${e[7]}`).map((u) => ({ u, from: X.device })) : []),
    ...(d.reasons.some((r) => r.kind === "slow_campaign") ? others("foreign_fail", `subnet:${net}`).map((u) => ({ u, from: X.subnet })) : []),
  ];
  const H = Y + 34 + links.length * GAP;
  const nodes = [
    { x: X.subnet, label: `${net}.*`, col: t.cols.subnet },
    { x: X.ip, label: e[6], col: t.cols.ip },
    { x: X.device, label: e[7], col: t.cols.device },
    { x: X.user, label: e[2], col: t.cols.user },
  ];
  return (
    <>
    {/* En celular el dibujo no cabe legible: los mismos datos en lista. */}
    <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-2 sm:hidden">
      {nodes.map((n) => (
        <div key={n.col} className="contents">
          <dt className="text-ink-2">{n.col}</dt>
          <dd className="font-semibold">{n.label}</dd>
        </div>
      ))}
      {links.length > 0 && (
        <div className="contents text-brand">
          <dt className="col-span-2 mt-3 font-medium">{t.remembered}</dt>
          <dd className="col-span-2 font-semibold">{links.map((l) => l.u).join(", ")}</dd>
        </div>
      )}
    </dl>
    <svg viewBox={`0 0 ${W} ${H}`} className="hidden h-auto w-full sm:block max-w-[860px]" role="img" aria-label={`${t.aria}: ${nodes.map((n) => `${n.col} ${n.label}`).join(", ")}. ${links.length ? `${t.remembered}: ${links.map((l) => l.u).join(", ")}` : ""}`}>
      {links.map(({ u, from }, i) => {
        const y = Y + 34 + i * GAP;
        const mid = from + (X.user - from) * 0.45;
        return (
          <g key={u}>
            <path d={`M${from},${Y} C${from + 8},${y} ${mid - 40},${y} ${mid + 20},${y} L${X.user},${y}`} fill="none" strokeWidth={1.75} strokeDasharray="6 4" className="stroke-brand" />
            <circle cx={X.user} cy={y} r={5.5} className="fill-brand" />
            <text x={X.user + 16} y={y + 5} className="fill-brand text-[15px] font-semibold">
              {u}
            </text>
          </g>
        );
      })}
      <line x1={X.subnet} x2={X.user} y1={Y} y2={Y} strokeWidth={2.5} className="stroke-ink" />
      {nodes.map((n) => (
        <g key={n.col}>
          <text x={n.x} y={20} textAnchor="middle" className="fill-ink-2 text-[14px]">
            {n.col}
          </text>
          <text x={n.x} y={46} textAnchor="middle" className="fill-ink text-[15px] font-semibold">
            {n.label}
          </text>
          <circle cx={n.x} cy={Y} r={7} strokeWidth={2.5} className="fill-paper stroke-ink" />
        </g>
      ))}
    </svg>
    <ul className="small mt-5 hidden flex-wrap gap-x-8 gap-y-2 sm:flex">
      <li className="flex items-center gap-2.5">
        <span className="h-[3px] w-5 rounded-full bg-ink" aria-hidden /> {t.plain}
      </li>
      {links.length > 0 && (
        <li className="flex items-center gap-2.5">
          <span className="w-6 border-t-2 border-dashed border-brand" aria-hidden /> {t.remembered}
        </li>
      )}
    </ul>
    </>
  );
}
