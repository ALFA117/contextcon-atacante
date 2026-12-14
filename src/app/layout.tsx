import type { Metadata, Viewport } from "next";
import { Archivo, Inter, JetBrains_Mono } from "next/font/google";
import { Providers } from "@/components/providers";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const archivo = Archivo({ variable: "--font-archivo", subsets: ["latin"], weight: ["800", "900"] });
const mono = JetBrains_Mono({ variable: "--font-jetbrains", subsets: ["latin"] });

const SITE = "https://mou-memory.vercel.app";
const TITLE = "Mou Memory · agentes que recuerdan al atacante";
const DESC =
  "4 agentes antifraude comparten memoria en Meko y atrapan los robos de cuenta que se reparten en el tiempo. Corrida real con 1,998 eventos sintéticos: $84,500 robados en silos contra $0 con memoria compartida.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: TITLE, template: "%s · Mou Memory" },
  description: DESC,
  applicationName: "Mou Memory",
  alternates: { canonical: "/" },
  openGraph: { type: "website", url: SITE, siteName: "Mou Memory", title: TITLE, description: DESC, locale: "es_MX" },
  twitter: { card: "summary_large_image", title: TITLE, description: DESC },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#fffdf5",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${inter.variable} ${archivo.variable} ${mono.variable} antialiased`}>
      <body>
        <a href="#contenido" className="skip-link">
          Saltar al contenido
        </a>
        <Providers>
          {children}
        </Providers>
      </body>
    </html>
  );
}
