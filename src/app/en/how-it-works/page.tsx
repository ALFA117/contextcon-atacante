import type { Metadata } from "next";
import { HowPage } from "@/components/how-page";
import { HOW } from "@/lib/how-i18n";

const h = HOW.en;
export const metadata: Metadata = {
  title: h.metaTitle,
  description: h.metaDesc,
  alternates: { canonical: h.path, languages: { es: HOW.es.path, en: h.path } },
  openGraph: { type: "website", siteName: "Mou Memory", locale: "en_US", url: h.path, title: `${h.metaTitle} | Mou Memory`, description: h.metaDesc, images: [{ url: "/en/opengraph-image", width: 1200, height: 630, alt: "Mou Memory" }] },
};

export default function HowItWorks() {
  return <HowPage lang="en" />;
}
