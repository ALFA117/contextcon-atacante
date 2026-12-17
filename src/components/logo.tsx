/* Marca: una m de dos arcos que comparten la pierna central (dos agentes, una memoria)
   y el punto que cierra la letra: el atacante, ya identificado. Mismo dibujo que app/icon.svg. */
export const MARK_PATH = "M5 25.5V14.5a5.5 5.5 0 0 1 11 0v11M16 14.5a5.5 5.5 0 0 1 11 0v2.5";

export function Mark({ className = "size-8" }: { className?: string }) {
  return (
    <svg viewBox="2 6 28 24" className={className} aria-hidden>
      <path d={MARK_PATH} fill="none" stroke="var(--brand)" strokeWidth="4.6" strokeLinecap="round" />
      <circle cx="27" cy="25" r="2.9" fill="var(--bad)" />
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
