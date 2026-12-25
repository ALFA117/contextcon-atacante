import type { ReactNode } from "react";
import { Ban, Check, Eye, TriangleAlert } from "lucide-react";

/* Lo que pasa en cada sistema en un momento del caso: neutro mientras no pasa nada, en rojo o en color de la memoria al final. */
export function Outcome({ label, tone, icon, children, showLabel = false }: { label: string; tone: "plain" | "bad" | "memo"; icon: "eye" | "pass" | "money" | "block"; children: ReactNode; showLabel?: boolean }) {
  const Icon = { eye: Eye, pass: Check, money: TriangleAlert, block: Ban }[icon];
  const box = { plain: "", bad: "bg-bad-soft text-bad", memo: "bg-brand-soft text-on-soft" }[tone];
  return (
    <div className={`flex flex-col gap-1 ${tone === "plain" ? "" : `rounded-control px-3 py-2 ${box}`}`}>
      <span className={`small font-semibold ${showLabel ? "" : "lg:sr-only"}`} style={tone === "plain" ? undefined : { color: "inherit" }}>
        {label}
      </span>
      <span className="flex gap-2">
        <Icon className="mt-[3px] size-5 shrink-0" strokeWidth={2} aria-hidden />
        <span className={tone === "plain" ? "" : "font-semibold"}>{children}</span>
      </span>
    </div>
  );
}
