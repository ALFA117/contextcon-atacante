"use client";

import { useEffect } from "react";
import { motion, stagger, useAnimate, useReducedMotion } from "motion/react";
import { ArrowDown, Play } from "lucide-react";
import { Button, press } from "./ui";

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

/* Ilustración del ataque lento: 20 intentos, uno cada ~2 h, cada uno en una
   cuenta distinta. Los vigilantes en silo solo ven ventanas de 2 h (cada una
   atrapa un punto suelto); la memoria compartida une los 20. */
const X0 = 28;
const X1 = 612;
const hx = (h: number) => X0 + (h / 72) * (X1 - X0);
const ATTEMPTS = Array.from({ length: 20 }, (_, i) => ({ x: hx(3 + i * 2), y: 46 + ((i * 7) % 5) * 26 }));
const FINAL = { x: hx(66), y: 98 };
const THREAD = `M${ATTEMPTS.map((p) => `${p.x.toFixed(1)} ${p.y}`).join(" L")} L${FINAL.x.toFixed(1)} ${FINAL.y}`;
const WINDOWS = [2, 9, 15]; // índices de intentos que cae dentro de una ventana de 2 h

function MemoryThread() {
  const reduce = useReducedMotion() ?? false;
  const path = [...ATTEMPTS, FINAL];
  return (
    <figure className="card relative overflow-hidden p-4 sm:p-5">
      <figcaption className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span className="t-label">Ilustración · ataque lento en 72 h</span>
        <span className="text-xs text-ink-3">1 intento cada ~2 h, cada uno en otra cuenta</span>
      </figcaption>
      <svg viewBox="0 0 640 210" className="thread-svg w-full" role="img" aria-label="Veinte intentos repartidos en 72 horas. Cada vigilante ve una ventana de 2 horas con un solo intento; la memoria compartida en Meko los une todos y bloquea el acceso final.">
        {[0, 12, 24, 36, 48, 60, 72].map((h) => (
          <g key={h}>
            <line x1={hx(h)} x2={hx(h)} y1={30} y2={176} stroke="var(--line)" />
            <text x={hx(h)} y={194} textAnchor="middle" className="t-num" fontSize="12" fill="var(--ink-3)">
              {h} h
            </text>
          </g>
        ))}
        {WINDOWS.map((i, k) => (
          <g key={i}>
            <rect x={ATTEMPTS[i].x - 8} y={30} width={16} height={146} rx={4} fill="color-mix(in srgb, var(--ink-3) 14%, transparent)" stroke="var(--line-strong)" strokeDasharray="3 3" />
            {k === 0 && (
              <text x={ATTEMPTS[i].x + 14} y={24} fontSize="12" fill="var(--ink-3)" className="thread-wide">
                un vigilante ve 2 h
              </text>
            )}
          </g>
        ))}
        {/* Línea base visible sin JavaScript; encima se dibuja la animada */}
        <path d={THREAD} fill="none" stroke="var(--accent)" strokeOpacity={0.3} strokeWidth={2} strokeLinejoin="round" />
        <motion.path
          d={THREAD}
          fill="none"
          stroke="var(--accent)"
          strokeWidth={2}
          strokeLinejoin="round"
          initial={reduce ? false : { pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 2.4, delay: 0.6, ease: [0.16, 1, 0.3, 1] }}
          style={{ filter: "drop-shadow(0 0 6px color-mix(in srgb, var(--accent) 60%, transparent))" }}
        />
        {ATTEMPTS.map((p, i) => (
          <g key={i} transform={`translate(${p.x} ${p.y})`}>
            <rect x={-4.5} y={-4.5} width={9} height={9} transform="rotate(45)" fill="var(--danger)" />
          </g>
        ))}
        {/* Pulso que recorre la memoria: el único movimiento continuo del hero */}
        {!reduce && (
          <motion.circle
            r={5}
            cx={0}
            cy={0}
            fill="var(--accent-strong)"
            initial={{ x: path[0].x, y: path[0].y }}
            animate={{ x: path.map((p) => p.x), y: path.map((p) => p.y) }}
            transition={{ duration: 7, repeat: Infinity, ease: "linear", delay: 3 }}
            style={{ filter: "drop-shadow(0 0 8px var(--accent))" }}
          />
        )}
        <g transform={`translate(${FINAL.x} ${FINAL.y})`}>
          <circle r={15} fill="color-mix(in srgb, var(--accent) 18%, transparent)" stroke="var(--accent)" strokeWidth={2} />
          <path d="M-6 0 L-2 4 L6 -5" fill="none" stroke="var(--accent)" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
          <text x={0} y={-24} textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--accent)">
            bloqueado
          </text>
        </g>
        <text x={hx(30)} y={176 - 6} fontSize="12" fill="var(--accent)" fontWeight="500">
          Meko recuerda los 20
        </text>
      </svg>
      <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-ink-3">
        <span className="flex items-center gap-1.5">
          <span className="inline-block size-2 rotate-45 bg-danger" aria-hidden /> intento del atacante
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-3 w-2 rounded-sm border border-dashed border-line-strong" aria-hidden /> ventana de un vigilante
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-0.5 w-4 bg-accent" aria-hidden /> memoria compartida
        </span>
      </div>
    </figure>
  );
}

export function Hero({ s }: { s: HeroStats }) {
  const [scope, animate] = useAnimate();
  const reduce = useReducedMotion();
  useEffect(() => {
    if (reduce) return;
    // El HTML del servidor ya es visible; la entrada solo corre tras hidratar.
    animate("[data-in]", { opacity: [0, 1], y: [18, 0] }, { delay: stagger(0.08), duration: 0.55, ease: [0.16, 1, 0.3, 1] });
  }, [animate, reduce]);

  const play = () => {
    document.getElementById("repeticion")?.scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
    window.dispatchEvent(new Event("mou:play"));
  };

  return (
    <section id="inicio" ref={scope} className="mx-auto grid max-w-7xl gap-10 px-4 pb-12 pt-10 sm:px-6 sm:pt-16 lg:grid-cols-[1.05fr_1fr] lg:items-center lg:gap-14 lg:pb-20">
      <div className="flex flex-col gap-6">
        <p data-in className="t-eyebrow">ContextCon · Reto 3: Remember the Attacker</p>
        <h1 data-in className="t-display text-[44px] sm:text-6xl xl:text-7xl">
          Los atacantes son pacientes.{" "}
          <span className="text-accent">Ahora los agentes recuerdan.</span>
        </h1>
        <p data-in className="max-w-xl text-lg text-ink-2">
          Cuatro agentes antifraude vigilan los mismos {s.events.toLocaleString("es-MX")} inicios de sesión dos veces: primero cada uno en su silo, después compartiendo memoria en
          Meko. Los ataques que se reparten en el tiempo solo caen en la segunda.
        </p>
        <div data-in className="flex flex-wrap gap-3">
          <Button variant="primary" icon={<Play className="size-4" aria-hidden />} onClick={play}>
            Ver la repetición
          </Button>
          <motion.a
            href="#ataques"
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            transition={press}
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line-strong px-5 text-[15px] text-ink hover:border-accent hover:text-accent"
          >
            <ArrowDown className="size-4" aria-hidden /> Ataque por ataque
          </motion.a>
        </div>
        <div data-in className="grid max-w-xl grid-cols-2 gap-3">
          <dl className="card p-4">
            <dt className="t-label">Robado con agentes en silo</dt>
            <dd className="t-num mt-1 text-3xl text-danger sm:text-4xl">{mx(s.isoStolen)}</dd>
            <dd className="mt-1 text-sm text-ink-3">
              {s.isoInTime} de {s.attacks} ataques frenados a tiempo
            </dd>
          </dl>
          <dl className="card border-[color-mix(in_srgb,var(--accent)_40%,transparent)] p-4">
            <dt className="t-label">Robado con memoria en Meko</dt>
            <dd className="t-num mt-1 text-3xl text-accent sm:text-4xl">{mx(s.shaStolen)}</dd>
            <dd className="mt-1 text-sm text-ink-3">
              {s.shaInTime} de {s.attacks} ataques frenados a tiempo
            </dd>
          </dl>
          <p className="col-span-2 text-xs text-ink-3">
            Corrida {s.meko ? "real en Meko" : "local"}, semilla {s.seed}: {s.events.toLocaleString("es-MX")} eventos sintéticos con {s.attacks} ataques escondidos. Los agentes no ven
            cuáles son.
          </p>
        </div>
      </div>
      <div data-in>
        <MemoryThread />
      </div>
    </section>
  );
}
