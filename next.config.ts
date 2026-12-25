import type { NextConfig } from "next";

const CSP_BASE = "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'";
// Todo sale de este mismo sitio: nada de otros dominios, ni para cargar ni para enviar. Next escribe código en línea, por eso
// 'unsafe-inline': es una segunda barrera, no una defensa completa contra código inyectado. En desarrollo Next usa eval.
const CSP =
  process.env.NODE_ENV === "production"
    ? `default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; ${CSP_BASE}`
    : CSP_BASE;

// Cabeceras de seguridad para todo el sitio (es un proyecto antifraude: que se note).
const SECURITY_HEADERS = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: CSP },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  // No anunciar el framework en cada respuesta.
  poweredByHeader: false,
  experimental: { globalNotFound: true },
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
