import type { Viewport } from "next";
import { Schibsted_Grotesk } from "next/font/google";
import type { ReactNode } from "react";
import { AmbientBackground } from "@/components/motion/ambient-background";
import { Entrances } from "@/components/motion/entrances";
import { Providers } from "@/components/providers";

const sans = Schibsted_Grotesk({ variable: "--font-schibsted", subsets: ["latin"] });

export const SITE = "https://mou-memory.vercel.app";

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#111310" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

/* Cada idioma tiene su propio layout raíz para que <html lang> sea el correcto desde el servidor (lectores de pantalla y buscadores). */
export function RootHtml({ lang, children }: { lang: "es" | "en"; children: ReactNode }) {
  return (
    <html lang={lang} className={`${sans.variable} antialiased`}>
      <body>
        <Providers>
          <AmbientBackground />
          {children}
          <Entrances />
        </Providers>
      </body>
    </html>
  );
}
