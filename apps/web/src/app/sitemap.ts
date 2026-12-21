import { sanityFetchMetadata } from "@workspace/sanity/live";
import { querySitemapData } from "@workspace/sanity/query";
import type { QuerySitemapDataResult } from "@workspace/sanity/types";
import type { MetadataRoute } from "next";

import { getBaseUrl } from "@/utils";

type Page = QuerySitemapDataResult["slugPages"][number];

type Singleton = QuerySitemapDataResult["homePage"];

const baseUrl = getBaseUrl();

/**
 * `/` and `/blog`, dated by their document's last edit, and left out when it
 * is noindex, as pages and posts are. With no document yet the route still
 * renders, so it stays listed, undated.
 */
function singletonEntry(
  doc: Singleton,
  entry: { url: string; priority: number },
): MetadataRoute.Sitemap {
  if (doc?.seoNoIndex) {
    return [];
  }

  return [
    {
      ...entry,
      lastModified: doc ? new Date(doc.lastModified) : undefined,
      changeFrequency: "weekly",
    },
  ];
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { data } = await sanityFetchMetadata({
    query: querySitemapData,
    perspective: "published",
  });

  const { homePage, blogIndex, slugPages, blogPages } = data;

  return [
    ...singletonEntry(homePage, { url: baseUrl, priority: 1 }),
    ...singletonEntry(blogIndex, { url: `${baseUrl}/blog`, priority: 0.9 }),
    ...slugPages.map((page: Page) => ({
      url: `${baseUrl}${page.slug}`,
      lastModified: new Date(page.lastModified),
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    ...blogPages.map((page: Page) => ({
      url: `${baseUrl}${page.slug}`,
      lastModified: new Date(page.lastModified),
      changeFrequency: "weekly" as const,
      priority: 0.5,
    })),
  ];
}
