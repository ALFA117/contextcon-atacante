import Link from "next/link";

export const metadata = { title: "Página no encontrada", robots: { index: false } };

export default function NotFound() {
  return (
    <main id="contenido" className="mx-auto flex min-h-dvh max-w-xl flex-col items-start justify-center gap-4 px-6">
      <h1 className="h1">No encontramos esta página.</h1>
      <p className="lead">El enlace está roto o la página ya no existe.</p>
      <Link href="/" className="inline-flex min-h-12 items-center rounded-control bg-brand px-5 font-semibold text-paper hover:bg-brand-strong">
        Volver al panel
      </Link>
    </main>
  );
}
