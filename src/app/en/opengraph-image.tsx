import { OG_SIZE, ogImage } from "@/lib/og";

export const alt = "Mou Memory: $84,500 MXN stolen with agents alone vs. $0 with shared memory in Meko";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpengraphImage() {
  return ogImage("en");
}
