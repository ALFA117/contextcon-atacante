import { ImageResponse } from "next/og";
import { MARK_PATH } from "@/components/logo";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#0a6b4f" }}>
        <svg width="124" height="106" viewBox="2 6 28 24">
          <path d={MARK_PATH} fill="none" stroke="#fff" strokeWidth="4.6" strokeLinecap="round" />
          <circle cx="27" cy="25" r="2.9" fill="#ffb4a8" />
        </svg>
      </div>
    ),
    size,
  );
}
