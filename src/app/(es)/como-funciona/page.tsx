import type { Metadata } from "next";
import { HowPage } from "@/components/how-page";
import { HOW } from "@/lib/how-i18n";

const h = HOW.es;
export const metadata: Metadata = {
  title: h.metaTitle,
  description: h.metaDesc,
  alternates: { canonical: h.path, languages: { es: h.path, en: HOW.en.path } },
  openGraph: { type: "website", siteName: "Mou Memory", locale: "es_MX", url: h.path, title: `${h.metaTitle} | Mou Memory`, description: h.metaDesc, images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "Mou Memory" }] },
};

export default function ComoFunciona() {
  return <HowPage lang="es" />;
}
