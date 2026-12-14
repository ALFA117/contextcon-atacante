import { ImageResponse } from "next/og";

export const alt = "Mou Memory: $84,500 robados con agentes solos contra $0 con memoria compartida en Meko";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const box = { border: "5px solid #111", boxShadow: "10px 10px 0 0 #111", borderRadius: 8 } as const;

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", gap: 28, padding: 48, background: "#FFFDF5", color: "#111", fontFamily: "sans-serif" }}>
        <div style={{ ...box, flex: 1.5, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 40, background: "#FFFDF5" }}>
          <div style={{ display: "flex", fontSize: 24, fontWeight: 700, letterSpacing: 3, border: "3px solid #111", padding: "4px 12px", alignSelf: "flex-start", background: "#F4EEDB" }}>CONTEXTCON · RETO 3</div>
          <div style={{ display: "flex", flexDirection: "column", fontSize: 96, fontWeight: 900, lineHeight: 0.95, letterSpacing: -3 }}>
            <span>RECUERDA</span>
            <span style={{ display: "flex" }}>
              AL&nbsp;<span style={{ background: "#06D6A0", padding: "0 12px" }}>ATACANTE.</span>
            </span>
          </div>
          <div style={{ fontSize: 34, fontWeight: 800 }}>MOU MEMORY</div>
        </div>
        <div style={{ ...box, flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", gap: 24, padding: 40, background: "#111", color: "#FFFDF5" }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: 28 }}>Agentes solos</span>
            <span style={{ fontSize: 80, fontWeight: 800, color: "#FF5DA2" }}>$84,500</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", borderTop: "4px dashed #FFFDF5", paddingTop: 20 }}>
            <span style={{ fontSize: 28 }}>Con memoria en Meko</span>
            <span style={{ fontSize: 80, fontWeight: 800, color: "#06D6A0" }}>$0</span>
          </div>
        </div>
      </div>
    ),
    size,
  );
}
