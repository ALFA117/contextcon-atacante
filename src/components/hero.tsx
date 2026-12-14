/* Bloques de entrada (se renderizan en el servidor: visibles sin JavaScript). */

export interface HeroStats {
  events: number;
  attacks: number;
  isoStolen: number;
  shaStolen: number;
  isoInTime: number;
  shaInTime: number;
  meko: boolean;
  seed: number;
}

const mx = (n: number) => `$${n.toLocaleString("es-MX")}`;

export function IntroBlock({ s }: { s: HeroStats }) {
  return (
    <section id="inicio" className="block flex flex-col justify-between gap-6 p-6 sm:p-8 md:col-span-2 lg:col-span-4">
      <span className="t-tag self-start rounded-[4px] border-2 border-ink bg-paper-2 px-2 py-1">ContextCon · Reto 3</span>
      <h1 className="t-display text-[40px] min-[380px]:text-[44px] sm:text-[64px] xl:text-[84px]">
        Recuerda
        <br />
        al <span className="bg-ok px-2">atacante.</span>
      </h1>
      <p className="max-w-2xl text-lg">
        4 agentes antifraude vigilan {s.events.toLocaleString("es-MX")} inicios de sesión con {s.attacks} ataques escondidos. Primero cada uno solo, después compartiendo memoria en Meko.{" "}
        <b>Dale play y compara.</b>
      </p>
    </section>
  );
}

export function ResultBlock({ s }: { s: HeroStats }) {
  return (
    <section aria-label="Resultado de la corrida" className="block flex flex-col justify-between gap-5 bg-ink p-6 text-paper sm:p-8 md:col-span-2 lg:col-span-2">
      <span className="t-tag text-paper">Resultado · dinero robado</span>
      <dl className="flex flex-col gap-4">
        <div>
          <dt className="font-bold">Agentes solos</dt>
          <dd className="t-num text-5xl font-bold text-bad sm:text-6xl">{mx(s.isoStolen)}</dd>
          <dd className="text-[15px] text-paper">
            frenaron {s.isoInTime} de {s.attacks} a tiempo
          </dd>
        </div>
        <div className="border-t-2 border-dashed border-paper pt-4">
          <dt className="font-bold">Con memoria en Meko</dt>
          <dd className="t-num text-5xl font-bold text-ok sm:text-6xl">{mx(s.shaStolen)}</dd>
          <dd className="text-[15px] text-paper">
            frenaron {s.shaInTime} de {s.attacks} a tiempo
          </dd>
        </div>
      </dl>
      <p className="text-[13px] text-paper">
        Corrida {s.meko ? "real en Meko" : "local"} · semilla {s.seed} · eventos sintéticos
      </p>
    </section>
  );
}

/* Ilustración plana del ataque lento: 20 intentos en 72 h; cada vigilante solo ve una
   ventana de 2 h, la memoria compartida los une y bloquea el acceso final. */
const X0 = 24;
const X1 = 316;
const hx = (h: number) => X0 + (h / 72) * (X1 - X0);
const ATT = Array.from({ length: 20 }, (_, i) => ({ x: hx(3 + i * 2), y: 70 + ((i * 7) % 5) * 26 }));
const FIN = { x: hx(66), y: 122 };
const THREAD = `M${ATT.map((p) => `${p.x.toFixed(1)} ${p.y}`).join(" L")} L${FIN.x.toFixed(1)} ${FIN.y}`;

export function SlowAttackArt() {
  return (
    <figure className="block dots flex flex-col gap-3 p-5 md:col-span-2 lg:col-span-2">
      <figcaption className="flex flex-col gap-1">
        <span className="t-tag self-start rounded-[4px] border-2 border-ink bg-info px-2 py-0.5">Por qué cuesta</span>
        <span className="t-title text-2xl">El ataque lento</span>
        <span className="text-[15px] text-ink-2">1 intento cada ~2 h, cada uno en otra cuenta. Ningún vigilante solo lo ve.</span>
      </figcaption>
      <svg viewBox="0 0 340 230" className="w-full" role="img">
        <title>Veinte intentos en 72 horas. Cada vigilante ve una ventana de 2 horas con un solo intento; la memoria compartida los une y bloquea el acceso final.</title>
        <rect x="6" y="40" width="328" height="160" fill="var(--paper)" stroke="var(--ink)" strokeWidth="2.5" rx="4" />
        {[2, 9, 15].map((i) => (
          <rect key={i} x={ATT[i].x - 7} y={44} width={14} height={152} fill="var(--paper-2)" stroke="var(--ink)" strokeWidth="1.5" strokeDasharray="4 3" />
        ))}
        <path d={THREAD} fill="none" stroke="var(--ink)" strokeWidth="5" strokeLinejoin="round" />
        <path d={THREAD} fill="none" stroke="var(--ok)" strokeWidth="2.5" strokeLinejoin="round" />
        {ATT.map((p, i) => (
          <rect key={i} x={p.x - 5} y={p.y - 5} width={10} height={10} transform={`rotate(45 ${p.x} ${p.y})`} fill="var(--bad)" stroke="var(--ink)" strokeWidth="1.8" />
        ))}
        <g transform={`translate(${FIN.x} ${FIN.y})`}>
          <rect x={-16} y={-16} width={32} height={32} fill="var(--ok)" stroke="var(--ink)" strokeWidth="2.5" rx="3" />
          <path d="M-7 0 L-2 5 L7 -6" fill="none" stroke="var(--ink)" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
        </g>
        <text x={6} y={26} fontSize="15" fontWeight="700" fill="var(--ink)" fontFamily="var(--font-jetbrains)">
          0 h
        </text>
        <text x={334} y={26} fontSize="15" fontWeight="700" fill="var(--ink)" textAnchor="end" fontFamily="var(--font-jetbrains)">
          72 h
        </text>
        <text x={FIN.x} y={222} fontSize="15" fontWeight="800" fill="var(--ink)" textAnchor="middle">
          bloqueado
        </text>
      </svg>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[14px]">
        <li className="flex items-center gap-1.5">
          <span className="inline-block size-2.5 rotate-45 border-[1.5px] border-ink bg-bad" aria-hidden /> intento
        </li>
        <li className="flex items-center gap-1.5">
          <span className="inline-block h-3.5 w-2.5 border-[1.5px] border-dashed border-ink bg-paper-2" aria-hidden /> lo que ve un vigilante
        </li>
        <li className="flex items-center gap-1.5">
          <span className="inline-block h-1.5 w-4 border-[1.5px] border-ink bg-ok" aria-hidden /> memoria compartida
        </li>
      </ul>
    </figure>
  );
}
