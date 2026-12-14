"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { motion, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform, type MotionValue } from "motion/react";

/* Fondo 3D, receta 5 ("objetos del tema flotando"), adaptada a fraude:
   escudos (la memoria que protege), candados (cuentas bloqueadas a tiempo) y
   monedas (el dinero que el atacante quiere sacar). Todo es CSS 3D real:
   solo transform y opacity, sin canvas. Capas: aurora lejana (parallax por
   scroll) y objetos a distintas profundidades (puntero + scroll). */

type Kind = "shield" | "coin" | "lock";
type Obj = { kind: Kind; x: string; y: string; size: number; depth: number; spin: number; delay: number; mobile?: boolean };

const FULL: Obj[] = [
  { kind: "shield", x: "74%", y: "10%", size: 190, depth: 0.95, spin: 14, delay: 0, mobile: true },
  { kind: "coin", x: "91%", y: "36%", size: 84, depth: 0.7, spin: 9, delay: -3, mobile: true },
  { kind: "lock", x: "86%", y: "56%", size: 92, depth: 0.55, spin: 16, delay: -5, mobile: true },
  { kind: "coin", x: "38%", y: "90%", size: 64, depth: 0.4, spin: 8, delay: -1 },
  { kind: "shield", x: "3%", y: "88%", size: 110, depth: 0.45, spin: 18, delay: -7, mobile: true },
  { kind: "lock", x: "50%", y: "4%", size: 54, depth: 0.25, spin: 20, delay: -9 },
  { kind: "coin", x: "64%", y: "84%", size: 48, depth: 0.22, spin: 7, delay: -4 },
  { kind: "shield", x: "48%", y: "26%", size: 60, depth: 0.15, spin: 22, delay: -11 },
];
const CALM: Obj[] = [
  { kind: "shield", x: "80%", y: "8%", size: 140, depth: 0.5, spin: 22, delay: 0, mobile: true },
  { kind: "lock", x: "6%", y: "60%", size: 70, depth: 0.35, spin: 24, delay: -6, mobile: true },
  { kind: "coin", x: "60%", y: "86%", size: 46, depth: 0.2, spin: 12, delay: -3 },
];

function ShieldPath({ check, bare }: { check: boolean; bare?: boolean }) {
  return (
    <svg viewBox="0 0 100 120" className="amb-svg" aria-hidden>
      <path d="M50 4 L92 20 V58 C92 86 72 106 50 116 C28 106 8 86 8 58 V20 Z" fill="var(--amb-fill)" stroke="currentColor" strokeWidth="3" />
      <path d="M50 16 L80 28 V58 C80 80 66 96 50 104 C34 96 20 80 20 58 V28 Z" fill="none" stroke="currentColor" strokeOpacity=".45" strokeWidth="1.5" />
      {bare ? null : check ? (
        <path d="M34 60 L46 72 L68 46" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        <g fill="currentColor">
          <circle cx="36" cy="52" r="4" />
          <circle cx="64" cy="48" r="4" />
          <circle cx="50" cy="76" r="4" />
          <path d="M36 52 L64 48 L50 76 Z" fill="none" stroke="currentColor" strokeWidth="1.5" />
        </g>
      )}
    </svg>
  );
}

function Shield({ size }: { size: number }) {
  const h = size * 1.2;
  return (
    <div className="amb-obj" style={{ width: size, height: h, color: "var(--accent)" }}>
      {[-5, -2, 2].map((z) => (
        <span key={z} className="amb-face amb-ghost" style={{ transform: `translateZ(${z}px)` }}>
          <ShieldPath check={false} bare />
        </span>
      ))}
      <span className="amb-face" style={{ transform: "translateZ(5px)" }}>
        <ShieldPath check />
      </span>
      <span className="amb-face" style={{ transform: "rotateY(180deg) translateZ(5px)" }}>
        <ShieldPath check={false} />
      </span>
    </div>
  );
}

function Coin({ size }: { size: number }) {
  const r = size / 2;
  const t = Math.max(6, size * 0.1);
  const seg = (2 * Math.PI * r) / 16;
  return (
    <div className="amb-obj" style={{ width: size, height: size, color: "var(--warn)" }}>
      {Array.from({ length: 16 }, (_, i) => (
        <span
          key={i}
          className="amb-edge"
          style={{ width: seg + 0.6, height: t, left: r - seg / 2, top: r - t / 2, transform: `rotateZ(${i * 22.5}deg) translateY(${-(r - 0.5)}px) rotateX(90deg)` }}
        />
      ))}
      {[1, -1].map((s) => (
        <span key={s} className="amb-coin-face" style={{ transform: `${s < 0 ? "rotateY(180deg) " : ""}translateZ(${t / 2}px)`, fontSize: size * 0.46 }}>
          $
        </span>
      ))}
    </div>
  );
}

function Lock({ size }: { size: number }) {
  const w = size;
  const bh = size * 0.72;
  const d = size * 0.34;
  const faces = [
    { w, h: bh, t: `translateZ(${d / 2}px)` },
    { w, h: bh, t: `rotateY(180deg) translateZ(${d / 2}px)` },
    { w: d, h: bh, t: `rotateY(90deg) translateZ(${w / 2}px)`, l: (w - d) / 2 },
    { w: d, h: bh, t: `rotateY(-90deg) translateZ(${w / 2}px)`, l: (w - d) / 2 },
    { w, h: d, t: `rotateX(90deg) translateZ(${bh / 2}px)`, top: (bh - d) / 2 },
    { w, h: d, t: `rotateX(-90deg) translateZ(${bh / 2}px)`, top: (bh - d) / 2 },
  ];
  return (
    <div className="amb-obj" style={{ width: w, height: size * 1.25, color: "var(--info)" }}>
      <span className="amb-shackle" style={{ width: w * 0.62, height: w * 0.62, left: w * 0.19, top: 0, borderWidth: Math.max(3, size * 0.07) }} />
      <div className="amb-obj" style={{ position: "absolute", top: size * 0.5, width: w, height: bh }}>
        {faces.map((f, i) => (
          <span key={i} className="amb-box" style={{ width: f.w, height: f.h, left: f.l ?? 0, top: f.top ?? 0, transform: f.t }}>
            {i === 0 && <span className="amb-keyhole" />}
          </span>
        ))}
      </div>
    </div>
  );
}

function Float({ o, px, py, scroll, reduce }: { o: Obj; px: MotionValue<number>; py: MotionValue<number>; scroll: MotionValue<number>; reduce: boolean }) {
  const range = 46 * o.depth;
  const x = useTransform(px, (v) => v * range);
  const yp = useTransform(py, (v) => v * range);
  const ys = useTransform(scroll, (v) => -v * 320 * o.depth);
  const y = useTransform([yp, ys] as MotionValue<number>[], ([a, b]: number[]) => a + b);
  return (
    <motion.div
      className="amb-float"
      style={{ left: o.x, top: o.y, x: reduce ? 0 : x, y: reduce ? 0 : y, scale: 0.7 + o.depth * 0.5, opacity: 0.3 + o.depth * 0.5 }}
    >
      <div className={`amb-bob ${reduce ? "" : "amb-animate"}`} style={{ animationDelay: `${o.delay}s` }}>
        <div className={`amb-spin ${reduce ? "" : "amb-animate"}`} style={{ animationDuration: `${o.spin}s`, animationDelay: `${o.delay}s` }}>
          {o.kind === "shield" && <Shield size={o.size} />}
          {o.kind === "coin" && <Coin size={o.size} />}
          {o.kind === "lock" && <Lock size={o.size} />}
        </div>
      </div>
    </motion.div>
  );
}

export function AmbientBackground() {
  const full = usePathname() === "/";
  const reduce = useReducedMotion() ?? false;
  const [mobile, setMobile] = useState(true);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const u = () => setMobile(mq.matches);
    u();
    mq.addEventListener("change", u);
    return () => mq.removeEventListener("change", u);
  }, []);

  const rx = useMotionValue(0);
  const ry = useMotionValue(0);
  const px = useSpring(rx, { stiffness: 40, damping: 18 });
  const py = useSpring(ry, { stiffness: 40, damping: 18 });
  useEffect(() => {
    if (reduce || !window.matchMedia("(pointer: fine)").matches) return;
    const on = (e: PointerEvent) => {
      rx.set((e.clientX / window.innerWidth - 0.5) * 2);
      ry.set((e.clientY / window.innerHeight - 0.5) * 2);
    };
    window.addEventListener("pointermove", on, { passive: true });
    return () => window.removeEventListener("pointermove", on);
  }, [reduce, rx, ry]);

  // Al bajar al panel (pantalla de trabajo) la escena se calma sola.
  const { scrollYProgress } = useScroll();
  const scroll = useSpring(scrollYProgress, { stiffness: 60, damping: 20 });
  const aurora = useTransform(scroll, (v) => v * -140);
  const calmDown = useTransform(scroll, [0, 0.22], [1, 0.4]);

  const list = (full ? FULL : CALM).filter((o) => !mobile || o.mobile);

  return (
    <div aria-hidden className={`amb-root ${full ? "amb-full" : "amb-calm"}`}>
      <motion.div className="amb-aurora" style={{ y: reduce ? 0 : aurora }}>
        <span className={`amb-blob amb-blob-1 ${reduce ? "" : "amb-animate"}`} />
        <span className={`amb-blob amb-blob-2 ${reduce ? "" : "amb-animate"}`} />
        <span className={`amb-blob amb-blob-3 ${reduce ? "" : "amb-animate"}`} />
      </motion.div>
      <div className="amb-grid" />
      <motion.div className="amb-stage" style={{ opacity: reduce || !full ? undefined : calmDown }}>
        {list.map((o, i) => (
          <Float key={`${o.kind}-${i}`} o={o} px={px} py={py} scroll={scroll} reduce={reduce} />
        ))}
      </motion.div>
      <div className="amb-vignette" />
    </div>
  );
}
