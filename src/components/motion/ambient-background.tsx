"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useMotionValue, useScroll, useSpring } from "motion/react";
import { memoryLight, scene } from "./memory-light";
import { useReduced } from "./use-reduced";

/* Fondo 3D: la memoria compartida como una pieza de 50 vértices, uno por cada cuenta de la corrida. Con los agentes solos
   está rota en fragmentos, cada uno por su lado; al prender la memoria se junta, y lo que guarda un agente recorre toda la
   pieza en lima. Los cuatro cuerpos que giran alrededor son los cuatro agentes. Es canvas 2D con proyección propia:
   Three.js pesaría casi la mitad de todo el JavaScript de la página para dibujar esto mismo. */

const ACCOUNTS = 50;
const FOV = 3.4;
type P3 = [number, number, number];

const GOLDEN = Math.PI * (3 - Math.sqrt(5));
const onSphere = (i: number, n: number): P3 => {
  const y = 1 - (i / (n - 1)) * 2;
  const r = Math.sqrt(1 - y * y);
  return [Math.cos(GOLDEN * i) * r, y, Math.sin(GOLDEN * i) * r];
};
const NODES = Array.from({ length: ACCOUNTS }, (_, i) => onSphere(i, ACCOUNTS));
// Las 96 caras (envolvente convexa de los 50 puntos), calculadas una vez y guardadas para no repetirlo en cada visita.
const FACES = "0 1 3,0 4 1,0 2 4,0 5 2,0 3 5,1 6 3,1 4 9,1 9 6,2 7 4,2 5 10,2 10 7,3 8 5,3 6 11,3 11 8,4 7 12,4 17 9,4 12 17,5 8 13,5 18 10,5 13 18,6 9 14,6 19 11,6 14 19,7 10 15,7 20 12,7 15 20,8 11 16,8 21 13,8 16 21,9 22 14,9 17 22,10 23 15,10 18 23,11 24 16,11 19 24,12 25 17,12 20 25,13 26 18,13 21 26,14 27 19,14 22 27,15 28 20,15 23 28,16 29 21,16 24 29,17 30 22,17 25 30,18 31 23,18 26 31,19 32 24,19 27 32,20 33 25,20 28 33,21 34 26,21 29 34,22 35 27,22 30 35,23 36 28,23 31 36,24 37 29,24 32 37,25 38 30,25 33 38,26 39 31,26 34 39,27 40 32,27 35 40,28 41 33,28 36 41,29 42 34,29 37 42,30 43 35,30 38 43,31 44 36,31 39 44,32 45 37,32 40 45,33 41 38,34 42 39,35 43 40,36 44 41,37 45 42,38 41 46,38 46 43,39 42 47,39 47 44,40 43 48,40 48 45,41 44 46,42 45 47,43 46 48,44 49 46,44 47 49,45 49 47,45 48 49,46 49 48"
  .split(",")
  .map((f) => {
    const v = f.split(" ").map(Number) as P3;
    const mid = [0, 1, 2].map((k) => (NODES[v[0]][k] + NODES[v[1]][k] + NODES[v[2]][k]) / 3) as P3;
    const len = Math.hypot(...mid);
    return { v, mid, dir: mid.map((c) => c / len) as P3 };
  });
// Polvo lejano, repartido en un volumen más grande. Fijo: el mismo en cada visita.
const DUST = Array.from({ length: 150 }, (_, i): P3 => {
  const [x, y, z] = onSphere(i, 150);
  const r = 1.5 + ((i * 7919) % 100) / 90;
  return [x * r, y * r, z * r];
});
const AGENTS = [0, 1, 2, 3].map((i) => ({ tilt: -0.9 + i * 0.6, speed: 0.16 + i * 0.035, phase: i * 1.7 }));

function palette() {
  const css = getComputedStyle(document.documentElement);
  const v = (n: string) => css.getPropertyValue(n).trim();
  return { mesh: v("--mesh"), brand: v("--brand"), lime: v("--brand-soft"), bad: v("--bad"), paper: v("--paper"), keep: Number(v("--mesh-keep")) };
}

export function AmbientBackground() {
  const full = /^\/(en\/?)?$/.test(usePathname());
  const reduced = useReduced();
  const canvas = useRef<HTMLCanvasElement>(null);
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const sx = useSpring(px, { stiffness: 40, damping: 18 });
  const sy = useSpring(py, { stiffness: 40, damping: 18 });
  const { scrollY } = useScroll();

  useEffect(() => {
    if (reduced || !matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const on = (e: PointerEvent) => {
      px.set((e.clientX / innerWidth - 0.5) * 2);
      py.set((e.clientY / innerHeight - 0.5) * 2);
    };
    addEventListener("pointermove", on, { passive: true });
    return () => removeEventListener("pointermove", on);
  }, [reduced, px, py]);

  useEffect(() => {
    const cv = canvas.current;
    const ctx = cv?.getContext("2d");
    if (!cv || !ctx) return;
    let w = 0;
    let h = 0;
    let raf = 0;
    let odd = false;
    let C = palette();
    const small = matchMedia("(max-width: 767px)");
    const ripples: { dir: P3; born: number }[] = [];
    let lastRipple = 0;
    let turnOf = 0;

    const draw = (ms: number) => {
      const t = reduced ? 9 : ms / 1000;
      const mobile = small.matches;
      const lit = memoryLight.get();
      const scroll = reduced ? 0 : scrollY.get();
      const away = full ? Math.min(1, scroll / Math.max(1, h * 0.9)) : 1;
      const mx = reduced ? 0 : sx.get();
      const my = reduced ? 0 : sy.get();
      // En la portada la malla rodea el texto; al bajar se va a la orilla y se atenúa.
      const R = (mobile ? Math.min(w * 0.62, h * 0.3) : Math.min(w * 0.32, h * 0.5)) * (1 + Math.sin(t * 0.7) * 0.012);
      const cx = (mobile ? 0.78 : 0.335 + away * 0.5) * w;
      const cy = (mobile ? 0.4 : 0.53) * h - (full ? Math.min(scroll, h) * 0.22 : 0);
      const spin = t * 0.07 + scroll * 0.0009 + mx * 0.16;
      const tilt = 0.34 + my * 0.12;
      const [cs, ss, ct, st] = [Math.cos(spin), Math.sin(spin), Math.cos(tilt), Math.sin(tilt)];
      const turn = ([x, y, z]: P3): P3 => {
        const Z0 = x * ss + z * cs;
        return [x * cs - z * ss, y * ct - Z0 * st, y * st + Z0 * ct];
      };
      const project = ([x, y, z]: P3, k = 1, still = false): P3 => {
        const [X, Y, Z] = still ? [x, y * ct - z * st, y * st + z * ct] : turn([x, y, z]);
        const f = FOV / (FOV + Z);
        return [cx + X * R * f + mx * 14 * k, cy + Y * R * f + my * 10 * k, Z];
      };
      // El texto manda: debajo del de la portada, y en todo el resto de la página, la malla se atenúa. Se borra por zonas ya
      // dibujada, y no figura por figura, para que ninguna línea que cruce o se encime llegue fuerte a una letra.
      const text = full ? scene.text?.getBoundingClientRect() : undefined;
      const end = text ? (scene.text?.closest("section")?.getBoundingClientRect().bottom ?? 0) : 0;
      const veil = (left: number, top: number, right: number, bottom: number, keep: number) => {
        const steps = 14; // orilla difuminada de 56 px
        ctx.globalCompositeOperation = "destination-out";
        ctx.globalAlpha = 1 - Math.pow(keep, 1 / steps);
        for (let i = 0; i < steps; i++) ctx.fillRect(left - i * 4, top - i * 4, right - left + i * 8, bottom - top + i * 8);
        ctx.globalCompositeOperation = "source-over";
      };

      ctx.clearRect(0, 0, w, h);
      // Capa lejana
      ctx.fillStyle = C.mesh;
      for (let i = 0; i < DUST.length; i += mobile ? 2 : 1) {
        const [x, y, z] = project(DUST[i], 0.35);
        if (z < -2.6) continue;
        ctx.globalAlpha = 0.34;
        ctx.fillRect(x, y, 1.6, 1.6);
      }
      // La pieza. `apart` separa las caras: 1 con los agentes solos, 0 con la memoria prendida.
      const apart = 1 - lit;
      const faces = FACES.map((f) => {
        const push = apart * (0.2 + (f.v[0] % 5) * 0.05);
        const shrink = 1 - apart * 0.26;
        const pts = f.v.map((n) => project([0, 1, 2].map((k) => f.mid[k] + (NODES[n][k] - f.mid[k]) * shrink + f.dir[k] * push) as P3));
        const [nx, ny, nz] = turn(f.dir);
        return { pts, nx, ny, nz, dir: f.dir };
      }).sort((a, b) => b.nz - a.nz);
      ctx.lineJoin = "round";
      ctx.lineWidth = 1;
      for (const { pts, nx, ny, nz, dir } of faces) {
        const front = nz < 0.12;
        ctx.beginPath();
        pts.forEach(([a, b], i) => (i ? ctx.lineTo(a, b) : ctx.moveTo(a, b)));
        ctx.closePath();
        if (front) {
          // Luz desde arriba a la izquierda: cada cara tiene su tono y la pieza se lee como volumen.
          const shade = Math.max(0, 0.5 + 0.5 * (nx * 0.55 + ny * 0.75 + nz * 0.35));
          ctx.fillStyle = C.mesh;
          ctx.globalAlpha = 0.03 + 0.25 * shade;
          ctx.fill();
          let glow = 0;
          for (const r of ripples) {
            const k = ((ms - r.born) / 1000) * 1.5 - Math.acos(Math.max(-1, Math.min(1, dir[0] * r.dir[0] + dir[1] * r.dir[1] + dir[2] * r.dir[2])));
            if (k > 0) glow = Math.max(glow, Math.exp(-k * 2.6));
          }
          if (glow > 0.02) {
            ctx.fillStyle = C.lime;
            ctx.globalAlpha = glow * lit * (end > h * 0.4 && !mobile ? 0.8 : 0.42);
            ctx.fill();
          }
        }
        ctx.strokeStyle = C.mesh;
        ctx.globalAlpha = front ? 0.42 : 0.1;
        ctx.stroke();
      }
      if (text && end > 0) veil(text.left - 8, text.top - 8, text.right + 8, text.bottom + 8, C.keep);
      veil(-40, end, w + 40, h + 40, mobile ? C.keep * 0.8 : C.keep);
      // Lo que queda por dibujar es de color fuerte: solo en la portada y nunca detrás del texto.
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, w, Math.max(0, end));
      if (text) ctx.rect(text.left - 16, text.top - 16, text.width + 32, text.height + 32);
      ctx.clip("evenodd");
      // Las cuentas vaciadas cuando los agentes trabajan solos.
      const at = NODES.map((n) => project(n, 1, false));
      ctx.fillStyle = C.bad;
      for (const i of scene.robbed) {
        const [x, y, z] = at[i] ?? [0, 0, 1];
        if (z > 0.25) continue;
        ctx.globalAlpha = (0.35 + 0.65 * apart);
        ctx.beginPath();
        ctx.arc(x, y, 5 * (FOV / (FOV + z)), 0, 7);
        ctx.fill();
      }
      // Agentes: la capa cercana, con más paralaje. Cada uno se une a la malla solo cuando comparten memoria.
      const agents = AGENTS.map((g) => {
        const a = t * g.speed + g.phase;
        const r = 1.24;
        const p: P3 = [Math.cos(a) * r, Math.sin(a) * Math.sin(g.tilt) * r, Math.sin(a) * Math.cos(g.tilt) * r];
        return project(p, 2.4, true);
      });
      const closest = agents.map(([x, y]) => at.reduce((best, n, i) => ((n[0] - x) ** 2 + (n[1] - y) ** 2 < (at[best][0] - x) ** 2 + (at[best][1] - y) ** 2 ? i : best), 0));
      agents.forEach(([x, y, z], i) => {
        const [nx, ny] = at[closest[i]];
        ctx.strokeStyle = C.brand;
        ctx.lineWidth = 1.5;
        ctx.globalAlpha = lit * 0.7;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(nx, ny);
        ctx.stroke();
        const r = 7 * (FOV / (FOV + z));
        ctx.globalAlpha = 1;
        ctx.fillStyle = lit > 0.5 ? C.lime : C.paper;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, 7);
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.stroke();
      });
      ctx.restore();
      // Lo que guarda un agente recorre la pieza completa.
      if (!reduced && lit > 0.6 && ms - lastRipple > 2300) {
        lastRipple = ms;
        ripples.push({ dir: NODES[closest[turnOf++ % 4]], born: ms });
        if (ripples.length > 3) ripples.shift();
      }
      ctx.globalAlpha = 1;
    };

    const loop = (ms: number) => {
      raf = requestAnimationFrame(loop);
      // En celular, y fuera de la portada, a la mitad de cuadros: cuida la batería y no se nota en algo tan lento.
      odd = !odd;
      if (odd && (small.matches || !full || scrollY.get() > h)) return;
      draw(ms);
    };
    const wake = () => {
      cancelAnimationFrame(raf);
      if (reduced) draw(0);
      else if (!document.hidden) raf = requestAnimationFrame(loop);
    };
    const size = () => {
      const dpr = Math.min(devicePixelRatio || 1, small.matches ? 2 : 1.5);
      w = cv.clientWidth;
      h = cv.clientHeight;
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw(performance.now());
    };
    const retheme = () => {
      C = palette();
      draw(performance.now());
    };
    size();
    wake();
    const ro = new ResizeObserver(size);
    ro.observe(cv);
    const scheme = matchMedia("(prefers-color-scheme: dark)");
    scheme.addEventListener("change", retheme);
    document.addEventListener("visibilitychange", wake);
    const offLight = reduced ? memoryLight.on("change", () => draw(0)) : undefined;
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      scheme.removeEventListener("change", retheme);
      document.removeEventListener("visibilitychange", wake);
      offLight?.();
    };
  }, [full, reduced, scrollY, sx, sy]);

  return <canvas ref={canvas} aria-hidden data-ambient className="pointer-events-none fixed inset-0 -z-10 size-full" />;
}
