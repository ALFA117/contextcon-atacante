import Link from "next/link";

export const metadata = { title: "Página no encontrada", robots: { index: false } };

export default function NotFound() {
  return (
    <main id="contenido" className="mx-auto flex min-h-dvh max-w-xl flex-col items-start justify-center gap-4 px-6">
      <p className="t-eyebrow">Error 404</p>
      <h1 className="t-display text-5xl">Esta página no la recuerda nadie.</h1>
      <p className="text-ink-2">El enlace está roto o la página ya no existe.</p>
      <Link href="/" className="inline-flex min-h-11 items-center rounded-full bg-accent px-5 font-semibold text-on-accent">
        Volver al panel
      </Link>
    </main>
  );
}
