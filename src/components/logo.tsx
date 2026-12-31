import { type Ink, type Layer, MARK_FULL, WORD } from "./logo-paths";

/* Marca: el mono de Mongli de frente. El pico de pelo en la frente dibuja la «m» de Mou, los mechones y las chapas van
   grabados y los puntos dentro de las dos «o» del nombre son ojos que vigilan. La geometría sale de scripts/logo.py.
   En claro el pelo es negro; en oscuro, oliva, para que se vea sin parecer canoso: los colores viven en globals.css. */
const LIGHT: Record<Ink, string> = { hair: "#15170f", strand: "#b3d334", cheek: "#b3d334", face: "#d6f25c", line: "#15170f" };
const TILE: Record<Ink, string> = { ...LIGHT, face: "#f1f8c8" }; // sobre la placa lima, la cara se aclara para no perderse
const THEMED: Record<Ink, string> = { ...LIGHT, hair: "var(--mark-hair)", strand: "var(--mark-strand)" };

/** El mono en SVG crudo de 128 × 128 (para los íconos y la imagen social). */
export function markSvg(on: "claro" | "placa") {
  const c = on === "claro" ? LIGHT : TILE;
  const layer = ([d, ink]: Layer) => `<path d="${d}" fill="${c[ink]}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">${MARK_FULL.map(layer).join("")}</svg>`;
}

/** El nombre en SVG crudo, en negro (para la imagen social). */
export const WORD_RATIO = WORD.width / 980;
export function wordSvg() {
  const dots = WORD.dots.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#8fae1f"/>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -760 ${WORD.width} 980"><path d="${WORD.mou}${WORD.memory}" fill="${LIGHT.hair}"/>${dots}</svg>`;
}

/** El mono con los colores del modo. */
export function Mark({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 128 128" className={className} aria-hidden>
      {MARK_FULL.map(([d, ink], i) => (
        <path key={i} d={d} fill={THEMED[ink]} />
      ))}
    </svg>
  );
}

export function Logo({ large = false }: { large?: boolean }) {
  return (
    <span className={`inline-flex items-center ${large ? "gap-3 sm:gap-4" : "gap-2.5"}`}>
      <Mark className={large ? "size-20 sm:size-28" : "size-11"} />
      <span className="sr-only">Mou Memory</span>
      <svg viewBox={`0 -760 ${WORD.width} 980`} className={`w-auto ${large ? "h-8 sm:h-11" : "h-[23px]"}`} aria-hidden>
        <path d={WORD.mou} fill="var(--ink)" />
        <path d={WORD.memory} fill="var(--ink)" />
        {WORD.dots.map(([cx, cy, r]) => (
          <circle key={cx} cx={cx} cy={cy} r={r} fill="var(--mark-dot)" />
        ))}
      </svg>
    </span>
  );
}
