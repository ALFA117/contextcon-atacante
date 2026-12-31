import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { markSvg, WORD_RATIO, wordSvg } from "@/components/logo";
import type { Lang } from "./i18n";

export const OG_SIZE = { width: 1200, height: 630 };
const T = {
  es: { h1: "Agentes antifraude que recuerdan al atacante.", alone: "MXN robados, agentes solos", meko: "MXN robados, con Meko" },
  en: { h1: "Fraud-detection agents that remember the attacker.", alone: "MXN stolen, agents alone", meko: "MXN stolen, with Meko" },
};

/* La escena de la portada con la marca, el mensaje y el resultado (pesos mexicanos). La foto va en JPG: Satori no lee WebP. */
export async function ogImage(lang: Lang) {
  const t = T[lang];
  const [bold, medium, photo] = await Promise.all([
    readFile(join(process.cwd(), "src/assets/schibsted-grotesk-700.ttf")),
    readFile(join(process.cwd(), "src/assets/schibsted-grotesk-500.ttf")),
    readFile(join(process.cwd(), "src/assets/og-escena.jpg"), "base64"),
  ]);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "56px 64px", background: "#cbc7bf", color: "#15170f", fontFamily: "Schibsted", fontWeight: 500 }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img alt="" width={OG_SIZE.width} height={OG_SIZE.height} src={`data:image/jpeg;base64,${photo}`} style={{ position: "absolute", left: 0, top: 0 }} />
        <div style={{ position: "absolute", left: 0, top: 0, width: 640, height: "100%", display: "flex", backgroundImage: "linear-gradient(90deg, rgba(233,232,227,0.8) 40%, rgba(233,232,227,0))" }} />
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img alt="" width={84} height={84} src={`data:image/svg+xml;base64,${Buffer.from(markSvg("claro")).toString("base64")}`} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img alt="" width={Math.round(42 * WORD_RATIO)} height={42} src={`data:image/svg+xml;base64,${Buffer.from(wordSvg()).toString("base64")}`} />
        </div>
        <div style={{ fontSize: 54, fontWeight: 700, letterSpacing: -2, lineHeight: 1.05, maxWidth: 510 }}>{t.h1}</div>
        <div style={{ display: "flex", gap: 40 }}>
          {[
            ["$84,500", t.alone, "#c42a1a", "transparent"],
            ["$0", t.meko, "#15170f", "#d6f25c"],
          ].map(([money, label, color, bg]) => (
            <div key={money} style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 6 }}>
              <span style={{ fontSize: 60, fontWeight: 700, letterSpacing: -2, color, background: bg, borderRadius: 10, padding: bg === "transparent" ? 0 : "0 12px" }}>{money}</span>
              <span style={{ fontSize: 24, color: "#3a3e30" }}>{label}</span>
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
