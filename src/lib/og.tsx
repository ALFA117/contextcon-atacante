import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { fieldData } from "@/components/field-data";
import type { PanelData } from "@/components/panel-data";
import type { Lang } from "./i18n";

export const OG_SIZE = { width: 1200, height: 630 };
const T = {
  es: { a: "Recuerda", b: "al atacante.", alone: "robados con agentes solos", meko: "robados con memoria en Meko" },
  en: { a: "Remember", b: "the attacker.", alone: "stolen with agents alone", meko: "stolen with memory in Meko" },
};
const W = 1200;
const H = 250;

/* Los mismos eventos de la portada: a la izquierda a oscuras, a la derecha con la luz prendida. */
export async function ogImage(lang: Lang) {
  const t = T[lang];
  const [font, raw] = await Promise.all([
    readFile(join(process.cwd(), "src/assets/archivo-expanded-black.ttf")),
    readFile(join(process.cwd(), "public/panel-data.json"), "utf8"),
  ]);
  const field = fieldData(JSON.parse(raw) as PanelData);
  const at = ([x, row]: readonly [number, number, ...unknown[]]) => [20 + (x / 10000) * (W - 40), 8 + (row / (field.rows - 1)) * (H - 16)] as const;
  const shapes = field.points
    .map((p) => {
      const [x, y] = at(p);
      const lit = x > W / 2;
      return p[2] && lit ? `<path d="M${x} ${y - 9}l9 9-9 9-9-9z" fill="#FF5DA2" stroke="#111" stroke-width="2"/>` : `<circle cx="${x}" cy="${y}" r="2.6" fill="${lit ? "#0a7f61" : "#3d3d3d"}"/>`;
    })
    .join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${shapes}</svg>`;
  const side = { width: W / 2, height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "44px 44px 40px" } as const;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", fontFamily: "Archivo" }}>
        {[
          { title: t.a, money: "$84,500", label: t.alone, background: "#111", color: "#FFFDF5", accent: "#FF5DA2" },
          { title: t.b, money: "$0", label: t.meko, background: "#06D6A0", color: "#111", accent: "#111" },
        ].map((h) => (
          <div key={h.title} style={{ ...side, background: h.background, color: h.color }}>
            <div style={{ fontSize: 58, letterSpacing: -3, whiteSpace: "nowrap" }}>{h.title}</div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ fontSize: 100, letterSpacing: -5, lineHeight: 1, color: h.accent }}>{h.money}</div>
              <div style={{ fontSize: 25, letterSpacing: -0.5 }}>{h.label}</div>
            </div>
          </div>
        ))}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img alt="" width={W} height={H} src={`data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`} style={{ position: "absolute", left: 0, top: 160 }} />
      </div>
    ),
    { ...OG_SIZE, fonts: [{ name: "Archivo", data: font, weight: 900 }] },
  );
}
