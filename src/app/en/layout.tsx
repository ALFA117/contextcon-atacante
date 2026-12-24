import type { Metadata } from "next";
import { RootHtml, SITE } from "@/components/root-html";
import "../globals.css";

export { viewport } from "@/components/root-html";

const TITLE = "Mou Memory: agents that remember the attacker";
const DESC =
  "4 fraud-detection agents share one memory in Meko and catch account takeovers that are spread across time. Real run on 1,998 synthetic events: $84,500 MXN stolen in silos vs. $0 with shared memory.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: TITLE, template: "%s | Mou Memory" },
  description: DESC,
  applicationName: "Mou Memory",
  alternates: { canonical: "/en", languages: { es: "/", en: "/en" } },
  openGraph: { type: "website", url: "/en", siteName: "Mou Memory", title: TITLE, description: DESC, locale: "en_US" },
  twitter: { card: "summary_large_image", title: TITLE, description: DESC },
  robots: { index: true, follow: true },
};

export default function EnLayout({ children }: LayoutProps<"/en">) {
  return <RootHtml lang="en">{children}</RootHtml>;
}
