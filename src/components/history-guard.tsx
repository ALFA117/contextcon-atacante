"use client";

import { useLayoutEffect } from "react";

/**
 * Un ancla nativa (<a href="#repeticion">) crea una entrada del historial sin estado, y el router de Next ignora un
 * «Atrás» que cae en una de esas (handlePopState sale si el estado es null). Si después se fue a otra página con <Link>,
 * Atrás cambiaba la dirección pero dejaba la otra página en pantalla. La barra de cada página (site-nav.tsx) pasa su ruta:
 * si se vuelve a una entrada sin estado de otra ruta, se recarga esa dirección y el navegador baja al #ancla. En la misma página ya lo hace solo.
 */
export function HistoryGuard({ path }: { path: string }) {
  // En el mismo paso en que aparece la página: con useEffect, un «Atrás» inmediato podía llegar antes que este aviso.
  useLayoutEffect(() => {
    const onPop = (e: PopStateEvent) => {
      if (e.state === null && location.pathname !== path) {
        // Sin esto, la recarga restaura la posición que dejó la otra página (casi siempre arriba) en vez de bajar al #ancla.
        history.scrollRestoration = "manual";
        location.reload();
      }
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [path]);
  return null;
}
