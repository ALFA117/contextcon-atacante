import { ImageResponse } from "next/og";

export const alt = "Mou Memory: $84,500 robados con agentes en silo contra $0 con memoria compartida en Meko";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: "linear-gradient(135deg, #070b0d 0%, #0b1a17 60%, #10233a 100%)", color: "#e8eeec", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <svg width="64" height="64" viewBox="0 0 32 32">
            <path d="M16 3 27.5 7.3v8.2c0 6.7-4.8 11.4-11.5 13.5C9.3 26.9 4.5 22.2 4.5 15.5V7.3z" fill="#0f2a22" stroke="#34d399" strokeWidth="1.6" />
            <circle cx="11" cy="14" r="2.1" fill="#34d399" />
            <circle cx="21" cy="12.6" r="2.1" fill="#34d399" />
            <circle cx="16" cy="21.6" r="2.1" fill="#fb7185" />
          </svg>
          <div style={{ fontSize: 36, fontWeight: 700 }}>Mou Memory</div>
          <div style={{ fontSize: 22, color: "#34d399", letterSpacing: 4, marginLeft: 12 }}>CONTEXTCON · REMEMBER THE ATTACKER</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", fontSize: 72, fontWeight: 700, lineHeight: 1.05, letterSpacing: -2 }}>
          <span>Los atacantes son pacientes.</span>
          <span style={{ color: "#34d399" }}>Ahora los agentes recuerdan.</span>
        </div>
        <div style={{ display: "flex", gap: 64, fontSize: 30 }}>
          <span style={{ display: "flex", gap: 14 }}>
            <b style={{ color: "#fb7185" }}>$84,500</b> robados en silo
          </span>
          <span style={{ display: "flex", gap: 14 }}>
            <b style={{ color: "#34d399" }}>$0</b> con memoria en Meko
          </span>
        </div>
      </div>
    ),
    size,
  );
}
