import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { RootHtml } from "@/components/root-html";
import "./globals.css";

// Con un layout raíz por idioma, la 404 global trae su propio <html> (ver global-not-found en la guía de Next).
export const metadata: Metadata = { title: "Página no encontrada | Mou Memory", robots: { index: false } };

export default function NotFound() {
  return (
    <RootHtml lang="es">
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-line">
        <div className="wrap flex h-16 items-center">
          <Link href="/" className="flex min-h-11 items-center" aria-label="Mou Memory, inicio">
            <Logo />
          </Link>
        </div>
      </header>
      <main id="contenido" className="wrap flex flex-1 flex-col items-start justify-center gap-5 py-16">
        <p className="small font-semibold">Error 404</p>
        <h1 className="h1 max-w-[18ch]">No encontramos esta página.</h1>
        <p className="lead max-w-[48ch]">El enlace está roto o la página ya no existe. La repetición y las decisiones siguen en el inicio.</p>
        <div className="flex flex-wrap gap-3">
          <Link href="/" className="inline-flex min-h-12 items-center rounded-control bg-brand px-6 font-semibold text-paper transition-colors hover:bg-brand-strong">
            Volver al inicio
          </Link>
          <Link href="/en" className="inline-flex min-h-12 items-center rounded-control border border-line-strong px-5 font-semibold text-ink transition-colors hover:border-ink hover:bg-surface">
            English version
          </Link>
        </div>
      </main>
    </div>
    </RootHtml>
  );
}
