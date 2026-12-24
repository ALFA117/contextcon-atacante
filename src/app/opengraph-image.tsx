import { OG_SIZE, ogImage } from "@/lib/og";

export const alt = "Mou Memory: $84,500 MXN robados con agentes solos contra $0 con memoria compartida en Meko";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpengraphImage() {
  return ogImage("es");
}
