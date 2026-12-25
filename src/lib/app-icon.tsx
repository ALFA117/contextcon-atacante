import { ImageResponse } from "next/og";
import { markSvg } from "@/components/logo";

/* El ícono de la app (marca sobre el lima de la memoria) en PNG del tamaño pedido: apple-icon, manifest y favicon.ico. */
export function appIcon(px: number) {
  const mark = Math.round(px * 0.733);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#d6f25c" }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse (Satori) no admite next/image */}
        <img alt="" width={mark} height={mark} src={`data:image/svg+xml;base64,${Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">${markSvg("#15170f", "#c42a1a")}</svg>`).toString("base64")}`} />
      </div>
    ),
    { width: px, height: px },
  );
}
