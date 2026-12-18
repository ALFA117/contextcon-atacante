import { ImageResponse } from "next/og";
import { markSvg } from "@/components/logo";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#d6f25c" }}>
        <img alt="" width={132} height={132} src={`data:image/svg+xml;base64,${Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">${markSvg("#15170f", "#d6f25c", "#c42a1a")}</svg>`).toString("base64")}`} />
      </div>
    ),
    size,
  );
}
