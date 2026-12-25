import type { Metadata } from "next";
import { RootHtml, SITE } from "@/components/root-html";
import "../globals.css";

export { viewport } from "@/components/root-html";

const TITLE = "Mou Memory: agentes que recuerdan al atacante";
// La imagen vive en app/opengraph-image.tsx (fuera del grupo para conservar su ruta), así que se declara aquí.
const IMAGE = { url: "/opengraph-image", width: 1200, height: 630, alt: "Mou Memory: $84,500 MXN robados con agentes solos contra $0 con memoria compartida en Meko" };
const DESC =
  "4 agentes antifraude comparten memoria en Meko y atrapan los robos de cuenta que se reparten en el tiempo. Corrida real con 1,998 eventos sintéticos: $84,500 MXN robados en silos contra $0 con memoria compartida.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: TITLE, template: "%s | Mou Memory" },
  description: DESC,
  applicationName: "Mou Memory",
  alternates: { canonical: "/", languages: { es: "/", en: "/en" } },
  openGraph: { type: "website", url: SITE, siteName: "Mou Memory", title: TITLE, description: DESC, locale: "es_MX", images: [IMAGE] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESC, images: [IMAGE] },
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return <RootHtml lang="es">{children}</RootHtml>;
}
