import type { Metadata } from "next";
import { CentroPage } from "@/components/centro/page";
import { CENTRO } from "@/lib/centro-i18n";

const t = CENTRO.en;
export const metadata: Metadata = {
  title: t.metaTitle,
  description: t.metaDesc,
  alternates: { canonical: t.path, languages: { es: CENTRO.es.path, en: t.path } },
  openGraph: { type: "website", siteName: "Mou Memory", locale: "en_US", url: t.path, title: `${t.metaTitle} | Mou Memory`, description: t.metaDesc, images: [{ url: "/en/opengraph-image", width: 1200, height: 630, alt: "Mou Memory" }] },
  twitter: { card: "summary_large_image", title: `${t.metaTitle} | Mou Memory`, description: t.metaDesc, images: ["/en/opengraph-image"] },
};

export default function ControlCenter() {
  return <CentroPage lang="en" />;
}
