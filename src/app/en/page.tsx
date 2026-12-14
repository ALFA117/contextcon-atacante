import type { Metadata } from "next";
import { HomePage } from "@/components/home-page";

const TITLE = "Mou Memory · agents that remember the attacker";
const DESC =
  "4 fraud-detection agents share one memory in Meko and catch account takeovers that are spread across time. Real run on 1,998 synthetic events: $84,500 stolen in silos vs. $0 with shared memory.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESC,
  alternates: { canonical: "/en", languages: { es: "/", en: "/en" } },
  openGraph: { type: "website", url: "/en", siteName: "Mou Memory", title: TITLE, description: DESC, locale: "en_US" },
  twitter: { card: "summary_large_image", title: TITLE, description: DESC },
};

export default function HomeEn() {
  return <HomePage lang="en" />;
}
