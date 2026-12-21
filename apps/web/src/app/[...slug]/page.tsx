import { Logger } from "@workspace/logger";
import {
  DRAFTS_WITHOUT_SESSION,
  getDynamicFetchOptions,
  sanityFetch,
  sanityFetchMetadata,
  sanityFetchStaticParams,
} from "@workspace/sanity/live";
import type { DynamicFetchOptions } from "@workspace/sanity/live";
import {
  querySlugPageData,
  querySlugPagePaths,
  querySlugPageSeo,
} from "@workspace/sanity/query";
import type { Metadata } from "next";
import { draftMode } from "next/headers";
import { notFound } from "next/navigation";
import type { JSX } from "react";

import { SlugPageContent } from "@/app/[...slug]/slug-page-content";
import { seoFromDocument } from "@/lib/seo";
import { PLACEHOLDER_SLUG } from "@/utils";

export const ensureStatic = "navigation";
// next dev logs an "instant" insight on draft navigations: expected, as the
// draft path blocks on purpose.

const logger = new Logger("PageSlug");

interface SlugParams {
  slug: string[];
}

export async function generateStaticParams(): Promise<SlugParams[]> {
  try {
    const { data: slugs } = await sanityFetchStaticParams({
      query: querySlugPagePaths,
    });

    if (!Array.isArray(slugs) || slugs.length === 0) {
      return [{ slug: [PLACEHOLDER_SLUG] }];
    }

    const paths: SlugParams[] = [];

    for (const slug of slugs) {
      if (!slug) {
        continue;
      }

      const parts = slug.split("/").filter(Boolean);
      paths.push({ slug: parts });
    }

    return paths;
  } catch (error) {
    logger.error("Error fetching slug paths", error);

    return [{ slug: [PLACEHOLDER_SLUG] }];
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<SlugParams>;
}): Promise<Metadata> {
  const [{ slug }, { perspective }] = await Promise.all([
    params,
    getDynamicFetchOptions(),
  ]);

  const slugString = `/${slug.join("/")}`;

  // Not awaited: seoFromDocument loads the site settings beside it.
  return seoFromDocument(fetchSlugPageSeo(slugString, perspective), {
    slug: slugString,
  });
}

async function fetchSlugPageSeo(
  slug: string,
  perspective: DynamicFetchOptions["perspective"],
) {
  const { data } = await sanityFetchMetadata({
    query: querySlugPageSeo,
    params: { slug },
    perspective,
  });

  return data;
}

export default async function SlugPage({
  params,
}: Readonly<{ params: Promise<SlugParams> }>): Promise<JSX.Element> {
  const { isEnabled: isDraftMode } = await draftMode();

  // Presentation sessions and local dev take the draft-aware path. No
  // Suspense: draft mode disables `use cache` entirely, so a boundary would
  // always paint its empty fallback; blocking keeps the previous page on
  // screen, as editors expect.
  if (isDraftMode || DRAFTS_WITHOUT_SESSION) {
    return <SlugPageInner params={params} />;
  }

  // Published render, with a real 404 — not a soft one streamed inside
  // Suspense.
  const { slug } = await params;
  const pageData = await getPublishedSlugPage(slug);

  if (!pageData) {
    notFound();
  }

  return <SlugPageContent editable={false} pageData={pageData} slug={slug} />;
}

// Cached published fetch; a miss lets the caller return a real 404.
async function getPublishedSlugPage(slug: string[]) {
  "use cache";
  const slugString = `/${slug.join("/")}`;

  const { data: pageData } = await sanityFetch({
    query: querySlugPageData,
    params: { slug: slugString },
    perspective: "published",
    stega: false,
  });

  return pageData;
}

async function SlugPageInner({
  params,
}: Readonly<{ params: Promise<SlugParams> }>) {
  const [{ slug }, { perspective, stega }] = await Promise.all([
    params,
    getDynamicFetchOptions(),
  ]);

  const pageData = await getDraftSlugPage({ slug, perspective, stega });

  if (!pageData) {
    notFound();
  }

  return <SlugPageContent editable={stega} pageData={pageData} slug={slug} />;
}

async function getDraftSlugPage({
  slug,
  perspective,
  stega,
}: SlugParams & DynamicFetchOptions) {
  "use cache";
  const slugString = `/${slug.join("/")}`;

  const { data: pageData } = await sanityFetch({
    query: querySlugPageData,
    params: { slug: slugString },
    perspective,
    stega,
  });

  return pageData;
}
