"use client";

import type { CentroDict } from "@/lib/centro-i18n";
import { money } from "@/lib/format";
import type { Snapshot } from "@/lib/live/store";
import { useCentro } from "./context";
import { plain } from "./format";

/** Cómo terminó la corrida, en una o dos frases. */
export function endText(t: CentroDict, snap: Snapshot): string {
  const b = snap.back;
  if (snap.source === "file") return t.end.file;
  if (!b) return t.end.run(snap.known.length);
  return t.end.week2(b.knew.accounts, b.forgot.accounts, b.learned) + (b.knew.stolen > 0 ? ` ${t.end.took(money(b.knew.stolen))}` : "");
}

/** Franja bajo el reloj: el final, o qué se recuerda al empezar la segunda semana. Se ve desde cualquier vista. */
export function Ending() {
  const { t, snap } = useCentro();
  // Recibe el foco al terminar: una pulsación de más aquí no hace nada.
  const strip = "outline-none border-b border-line-strong bg-surface px-4 py-2";
  if (snap.status === "ended") return <p id="cc-fin" tabIndex={-1} className={`${strip} font-semibold`}>{endText(t, snap)}</p>;
  if (snap.source !== "week2") return null;
  return (
    <p className={strip}>
      <b className="font-semibold">{t.end.later}</b>{" "}
      {snap.remembered.length ? <>{t.end.recall} {snap.remembered.map((p) => <mark key={p.entity} className="cc-mark id mr-1.5 whitespace-nowrap">{plain(p.entity)}</mark>)}</> : t.end.blank}
    </p>
  );
}
