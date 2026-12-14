import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#FFD23F" }}>
        <svg width="132" height="132" viewBox="0 0 32 32">
          <path d="M16 3 27.5 7.3v8.2c0 6.7-4.8 11.4-11.5 13.5C9.3 26.9 4.5 22.2 4.5 15.5V7.3z" fill="#06D6A0" stroke="#111" strokeWidth="2" />
          <path d="M11 14 21 12.6 16 21.6z" fill="none" stroke="#111" strokeWidth="1.6" />
          <circle cx="11" cy="14" r="2.1" fill="#FFFDF5" stroke="#111" strokeWidth="1.4" />
          <circle cx="21" cy="12.6" r="2.1" fill="#FFFDF5" stroke="#111" strokeWidth="1.4" />
          <circle cx="16" cy="21.6" r="2.1" fill="#FF5DA2" stroke="#111" strokeWidth="1.4" />
        </svg>
      </div>
    ),
    size,
  );
}
