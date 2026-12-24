import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { fieldData } from "@/components/field-data";
import type { PanelData } from "@/components/panel-data";
import { markSvg } from "@/components/logo";
import type { Lang } from "./i18n";

export const OG_SIZE = { width: 1200, height: 630 };
const T = {
  es: { h1: "Agentes antifraude que recuerdan al atacante.", alone: "MXN robados con agentes solos", meko: "MXN robados con memoria en Meko" },
  en: { h1: "Fraud-detection agents that remember the attacker.", alone: "MXN stolen with agents alone", meko: "MXN stolen with memory in Meko" },
};
const W = 1072;
const H = 170;

/* Marca, mensaje y resultado sobre los eventos reales de la corrida, con los hilos que encontró la memoria. */
export async function ogImage(lang: Lang) {
  const t = T[lang];
  const [bold, medium, raw] = await Promise.all([
    readFile(join(process.cwd(), "src/assets/schibsted-grotesk-700.ttf")),
    readFile(join(process.cwd(), "src/assets/schibsted-grotesk-500.ttf")),
    readFile(join(process.cwd(), "public/panel-data.json"), "utf8"),
  ]);
  const field = fieldData(JSON.parse(raw) as PanelData);
  const at = ([x, row]: readonly [number, number, ...unknown[]]) => [(5 + (x / 10000) * (W - 10)).toFixed(1), (5 + (row / (field.rows - 1)) * (H - 10)).toFixed(1)];
  const dots = (attacker: boolean) =>
    field.points
      .filter((p) => !!p[2] === attacker)
      .map((p) => `<circle cx="${at(p)[0]}" cy="${at(p)[1]}" r="${attacker ? 4.5 : 1.9}"/>`)
      .join("");
  const lines = field.threads.map((th) => `<polyline points="${th.path.map((p) => at(p).join(",")).join(" ")}"/>`).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><g fill="#bcc0b2">${dots(false)}</g><g fill="none" stroke="#15170f" stroke-width="2.5" stroke-linejoin="round">${lines}</g><g fill="#c42a1a">${dots(true)}</g></svg>`;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "52px 64px", background: "#fff", color: "#15170f", fontFamily: "Schibsted", fontWeight: 500 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 34, letterSpacing: -1 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img alt="" width={52} height={52} src={`data:image/svg+xml;base64,${Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">${markSvg("#15170f", "#c42a1a")}</svg>`).toString("base64")}`} />
          <div style={{ display: "flex", gap: 9 }}>
            <span style={{ fontWeight: 700 }}>Mou</span>
            <span>Memory</span>
          </div>
        </div>
        <div style={{ fontSize: 62, fontWeight: 700, letterSpacing: -2, lineHeight: 1.08, maxWidth: 860 }}>{t.h1}</div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img alt="" width={W} height={H} src={`data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`} />
        <div style={{ display: "flex", gap: 40 }}>
          {[
            ["$84,500", t.alone, "#c42a1a", "transparent"],
            ["$0", t.meko, "#15170f", "#d6f25c"],
          ].map(([money, label, color, bg]) => (
            <div key={money} style={{ display: "flex", alignItems: "baseline", gap: 14 }}>
              <span style={{ fontSize: 54, fontWeight: 700, letterSpacing: -2, color, background: bg, borderRadius: 10, padding: bg === "transparent" ? 0 : "0 12px" }}>{money}</span>
              <span style={{ fontSize: 22, color: "#51554a" }}>{label}</span>
            </div>
          ))}
        </div>
      </div>
    ),
    {
      ...OG_SIZE,
      fonts: [
        { name: "Schibsted", data: bold, weight: 700 },
        { name: "Schibsted", data: medium, weight: 500 },
      ],
    },
  );
}
