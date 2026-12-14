import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Space_Grotesk } from "next/font/google";
import { AmbientBackground } from "@/components/ambient-background";
import { Providers } from "@/components/providers";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const grotesk = Space_Grotesk({ variable: "--font-grotesk", subsets: ["latin"], weight: ["500", "600", "700"] });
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
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#070b0d" },
    { media: "(prefers-color-scheme: light)", color: "#f3f6f5" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

// Aplica el tema guardado (o el del sistema) antes de pintar, sin parpadeo.
const themeScript = `try{var t=localStorage.getItem("mou-theme");if(!t)t=matchMedia("(prefers-color-scheme: light)").matches?"light":"dark";document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" data-theme="dark" suppressHydrationWarning className={`${inter.variable} ${grotesk.variable} ${mono.variable} antialiased`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <a href="#contenido" className="skip-link">
          Saltar al contenido
        </a>
        <Providers>
          <AmbientBackground />
          {children}
        </Providers>
      </body>
    </html>
  );
}
