import type { Metadata } from "next";
import { CentroPage } from "@/components/centro/page";
import { CENTRO } from "@/lib/centro-i18n";

const t = CENTRO.es;
export const metadata: Metadata = {
  title: t.metaTitle,
  description: t.metaDesc,
  alternates: { canonical: t.path, languages: { es: t.path, en: CENTRO.en.path } },
  openGraph: { type: "website", siteName: "Mou Memory", locale: "es_MX", url: t.path, title: `${t.metaTitle} | Mou Memory`, description: t.metaDesc, images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "Mou Memory" }] },
  twitter: { card: "summary_large_image", title: `${t.metaTitle} | Mou Memory`, description: t.metaDesc, images: ["/opengraph-image"] },
};

export default function Centro() {
  return <CentroPage lang="es" />;
}
