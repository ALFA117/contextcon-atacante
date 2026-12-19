// Clases de botón sin "use client", para usarlas también en componentes del servidor.
/* Tres niveles de botón. Primario: la única acción que importa en esa pantalla. Secundario: la alternativa.
   Fantasma: herramientas y ajustes. */
export type Variant = "primary" | "secondary" | "ghost";
const VARIANT: Record<Variant, string> = {
  primary: "min-h-12 bg-brand px-6 text-paper hover:bg-brand-strong",
  secondary: "min-h-12 border border-line-strong bg-paper px-5 text-ink hover:border-ink hover:bg-surface",
  ghost: "min-h-11 px-3 text-ink-2 hover:bg-surface hover:text-ink",
};
export const buttonClass = (v: Variant) =>
  `inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-control font-semibold transition-[background-color,border-color,color,transform] duration-150 active:translate-y-px disabled:pointer-events-none disabled:opacity-45 ${VARIANT[v]}`;

