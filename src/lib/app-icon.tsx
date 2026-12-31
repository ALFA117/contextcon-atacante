import { ImageResponse } from "next/og";
import { markSvg } from "@/components/logo";

/* El ícono de la app (la marca sobre una placa lima) en PNG del tamaño pedido: apple-icon y manifest. */
export function appIcon(px: number) {
  const mark = Math.round(px * 0.82);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#d6f25c" }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse (Satori) no admite next/image */}
        <img alt="" width={mark} height={mark} src={`data:image/svg+xml;base64,${Buffer.from(markSvg("placa")).toString("base64")}`} />
      </div>
    ),
    { width: px, height: px },
  );
}
