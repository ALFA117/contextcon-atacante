/* Marca: un elefante de frente, porque nunca olvida (la memoria compartida). Junto a la trompa,
   el punto rojo: el atacante, ya atrapado. Mismo dibujo en app/icon.svg, apple-icon y la imagen para compartir. */
export const EAR_L = "M11.2 5.2C5.6 4.2 1.6 8 1.6 13.4c0 5 3 8.6 7.6 8.9z";
export const EAR_R = "M20.8 5.2c5.6-1 9.6 2.8 9.6 8.2 0 5-3 8.6-7.6 8.9z";
export const HEAD =
  "M16 4.6c-3.6 0-5.9 2.5-5.9 6.2 0 3.6 1.3 6.4 2.7 8.8v4.9a4.7 4.7 0 0 0 4.7 4.7h1.6v-4.2h-.8a1.2 1.2 0 0 1-1.2-1.2v-3.6c2.7-2.3 4.8-5.5 4.8-9.4 0-3.7-2.3-6.2-5.9-6.2z";

/** Elefante en SVG crudo (para icon.svg, og y diapositivas). */
export function markSvg(ink: string, cut: string, dot: string) {
  return `<path d="${EAR_L}" fill="${ink}"/><path d="${EAR_R}" fill="${ink}"/><path d="${HEAD}" fill="${ink}" stroke="${cut}" stroke-width="1.5"/><circle cx="13.3" cy="12.6" r="1.15" fill="${cut}"/><circle cx="18.7" cy="12.6" r="1.15" fill="${cut}"/><circle cx="23.4" cy="27" r="2.3" fill="${dot}"/>`;
}

export function Mark({ className = "size-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <path d={EAR_L} fill="var(--ink)" />
      <path d={EAR_R} fill="var(--ink)" />
      <path d={HEAD} fill="var(--ink)" stroke="var(--paper)" strokeWidth="1.5" />
      <circle cx="13.3" cy="12.6" r="1.15" fill="var(--paper)" />
      <circle cx="18.7" cy="12.6" r="1.15" fill="var(--paper)" />
      <circle cx="23.4" cy="27" r="2.3" fill="var(--bad)" />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="inline-flex items-center gap-2.5">
      <Mark />
      <span className="whitespace-nowrap text-[21px] leading-none tracking-[-0.03em]">
        <b className="font-bold">Mou</b> <span className="font-medium">Memory</span>
      </span>
    </span>
  );
}
