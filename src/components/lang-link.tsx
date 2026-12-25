"use client";

import type { ComponentProps } from "react";

/** Lo que se conserva al cambiar de idioma: una sección de la portada o un momento de la corrida (el panel lee el hash al cargar). */
const KEEP = /^#(evento-\d+|repeticion|ataques|decisiones|semana-2|semillas|dificil|caso|meko|intenta|revisa)$/;

/** Enlace al otro idioma que lleva consigo el #evento-N o la sección en la que estás, para no perder la decisión elegida. */
export function LangLink({ href, ...rest }: ComponentProps<"a"> & { href: string }) {
  return (
    <a
      href={href}
      {...rest}
      onClick={(e) => {
        e.currentTarget.href = KEEP.test(location.hash) ? href + location.hash : href;
      }}
    />
  );
}
