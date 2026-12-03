import type { MetadataRoute } from "next";
import { getSitemapEntries } from "@/lib/catalog";
import { SITE_URL } from "@/lib/site";

// Se arma con lo que está activo en la base. Una hora de caché alcanza: un
// producto nuevo aparece en Google días después de todos modos.
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { stores, products, providers, events } = await getSitemapEntries();
  const page = (path: string, lastModified?: string, priority = 0.6): MetadataRoute.Sitemap[number] => ({
    url: `${SITE_URL}${path}`,
    lastModified: lastModified ? new Date(lastModified) : undefined,
    priority,
  });
  return [
    page("/", undefined, 1),
    page("/about", undefined, 0.4),
    page("/faq", undefined, 0.4),
    page("/support", undefined, 0.3),
    page("/privacy", undefined, 0.2),
    page("/terms", undefined, 0.2),
    ...stores.map((s) => page(`/store/${s.id}`, s.created_at, 0.8)),
    ...providers.map((p) => page(`/provider/${p.id}`, p.created_at, 0.8)),
    ...events.map((e) => page(`/event/${e.id}`, e.created_at, 0.7)),
    ...products.map((p) => page(`/product/${p.id}`, p.created_at, 0.6)),
  ];
}
