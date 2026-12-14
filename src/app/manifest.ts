import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Mou Memory",
    short_name: "Mou Memory",
    description: "Agentes antifraude que comparten memoria en Meko para atrapar robos de cuenta.",
    start_url: "/",
    display: "standalone",
    background_color: "#070b0d",
    theme_color: "#070b0d",
    lang: "es",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}
