import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: "https://mou-memory.vercel.app/", changeFrequency: "weekly", priority: 1, alternates: { languages: { en: "https://mou-memory.vercel.app/en" } } },
    { url: "https://mou-memory.vercel.app/en", changeFrequency: "weekly", priority: 1, alternates: { languages: { es: "https://mou-memory.vercel.app/" } } },
  ];
}
