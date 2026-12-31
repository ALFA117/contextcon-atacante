import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: "https://mou-memory.vercel.app/", changeFrequency: "weekly", priority: 1, alternates: { languages: { en: "https://mou-memory.vercel.app/en" } } },
    { url: "https://mou-memory.vercel.app/en", changeFrequency: "weekly", priority: 1, alternates: { languages: { es: "https://mou-memory.vercel.app/" } } },
    { url: "https://mou-memory.vercel.app/como-funciona", changeFrequency: "monthly", priority: 0.8, alternates: { languages: { en: "https://mou-memory.vercel.app/en/how-it-works" } } },
    { url: "https://mou-memory.vercel.app/en/how-it-works", changeFrequency: "monthly", priority: 0.8, alternates: { languages: { es: "https://mou-memory.vercel.app/como-funciona" } } },
    { url: "https://mou-memory.vercel.app/centro", changeFrequency: "monthly", priority: 0.9, alternates: { languages: { en: "https://mou-memory.vercel.app/en/control-center" } } },
    { url: "https://mou-memory.vercel.app/en/control-center", changeFrequency: "monthly", priority: 0.9, alternates: { languages: { es: "https://mou-memory.vercel.app/centro" } } },
  ];
}
