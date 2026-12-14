import Link from "next/link";

export const metadata = { title: "Página no encontrada", robots: { index: false } };

export default function NotFound() {
  return (
    <main id="contenido" className="mx-auto flex min-h-dvh max-w-xl flex-col items-start justify-center gap-4 px-6">
      <p className="t-eyebrow">Error 404</p>
      <h1 className="t-display text-5xl">Esta página no la recuerda nadie.</h1>
      <p className="text-lg">El enlace está roto o la página ya no existe.</p>
      <Link href="/" className="brut-sm press inline-flex min-h-12 items-center bg-action px-5 font-bold">
        Volver al panel
      </Link>
    </main>
  );
}
