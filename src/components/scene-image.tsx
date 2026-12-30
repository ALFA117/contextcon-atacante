/* Las fotos del orangután (hechas en local con FLUX.2, ver docs/notas-de-diseno.md). Son decorativas: lo que cuentan ya está
   en el texto y en las cifras. Cada una tiene versión de día y de noche, y un recorte para celular. */
type Shot = "solo" | "meko";

export function SceneImage({ shot, first = false }: { shot: Shot; first?: boolean }) {
  const wide = (time: "dia" | "noche") => `/arte/${time}-${shot}-1080.webp 1080w, /arte/${time}-${shot}-1600.webp 1600w`;
  return (
    <picture>
      <source media="(max-width: 639px) and (prefers-color-scheme: dark)" srcSet={`/arte/noche-${shot}-movil.webp`} />
      <source media="(max-width: 639px)" srcSet={`/arte/dia-${shot}-movil.webp`} />
      <source media="(prefers-color-scheme: dark)" srcSet={wide("noche")} sizes="100vw" />
      <img
        src={`/arte/dia-${shot}-1600.webp`}
        srcSet={wide("dia")}
        sizes="100vw"
        alt=""
        width={1600}
        height={896}
        decoding="async"
        fetchPriority={first ? "high" : "low"}
        className="scene-img"
      />
    </picture>
  );
}

/** Foto de detalle dentro de una tarjeta, también con versión de noche. */
export function Photo({ name, width, height, first = false, className = "" }: { name: "cuentas" | "red" | "retrato" | "tejedor"; first?: boolean; width: number; height: number; className?: string }) {
  return (
    <picture>
      <source media="(prefers-color-scheme: dark)" srcSet={`/arte/${name}-noche.webp`} />
      <img src={`/arte/${name}.webp`} alt="" width={width} height={height} loading={first ? "eager" : "lazy"} fetchPriority={first ? "high" : "auto"} decoding="async" className={`size-full object-cover ${className}`} />
    </picture>
  );
}
