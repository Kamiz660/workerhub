import type { MetadataRoute } from "next";
import {
  getQualifyingTradeLocationPairs,
  getSiteUrl,
} from "@/lib/seo";
import { getAllWorkersServer } from "@/services/workers-server";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl();
  // Strict mode in production: fails loudly rather than serving an incomplete sitemap
  const { workers } = await getAllWorkersServer(true);
  const qualifyingPairs = getQualifyingTradeLocationPairs(workers);
  const now = new Date();

  const entries: MetadataRoute.Sitemap = [
    {
      url: `${siteUrl}/`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 1.0,
    },
    {
      url: `${siteUrl}/workers`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.8,
    },
    ...qualifyingPairs.map((pair) => ({
      url: `${siteUrl}/services/${pair.trade.slug}/${pair.locationSlug}`,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: 0.9,
    })),
    ...workers.map((worker) => ({
      url: `${siteUrl}/workers/${worker.id}`,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
  ];

  return entries;
}
