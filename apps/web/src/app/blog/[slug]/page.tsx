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
  queryBlogPaths,
  queryBlogSlugPageData,
  queryBlogSlugPageSeo,
} from "@workspace/sanity/query";
import type { Metadata } from "next";
import { draftMode } from "next/headers";
import { notFound } from "next/navigation";
import type { JSX } from "react";

import { BlogPostContent } from "@/app/blog/[slug]/blog-post-content";
import { seoFromDocument } from "@/lib/seo";
import { PLACEHOLDER_SLUG } from "@/utils";

export const ensureStatic = "navigation";
// next dev logs an "instant" insight on draft navigations: expected, as the
// draft path blocks on purpose.

const logger = new Logger("BlogSlug");

interface BlogParams {
  slug: string;
}

export async function generateStaticParams(): Promise<BlogParams[]> {
  try {
    const { data: slugs } = await sanityFetchStaticParams({
      query: queryBlogPaths,
    });

    if (!Array.isArray(slugs) || slugs.length === 0) {
      return [{ slug: PLACEHOLDER_SLUG }];
    }

    const paths: BlogParams[] = [];

    for (const slug of slugs) {
      if (!slug) {
        continue;
      }

      const path = slug.split("/").at(2);

      if (path) {
        paths.push({ slug: path });
      }
    }

    return paths;
  } catch (error) {
    logger.error("Error fetching blog paths", error);

    return [{ slug: PLACEHOLDER_SLUG }];
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<BlogParams>;
}): Promise<Metadata> {
  const [{ slug }, { perspective }] = await Promise.all([
    params,
    getDynamicFetchOptions(),
  ]);

  const slugString = `/blog/${slug}`;

  // Not awaited: seoFromDocument loads the site settings beside it.
  return seoFromDocument(fetchBlogPostSeo(slugString, perspective), {
    slug: slugString,
    pageType: "article",
  });
}

async function fetchBlogPostSeo(
  slug: string,
  perspective: DynamicFetchOptions["perspective"],
) {
  const { data } = await sanityFetchMetadata({
    query: queryBlogSlugPageSeo,
    params: { slug },
    perspective,
  });

  return data;
}

export default async function BlogSlugPage({
  params,
}: Readonly<{
  params: Promise<BlogParams>;
}>): Promise<JSX.Element> {
  const { isEnabled: isDraftMode } = await draftMode();

  // Presentation sessions and local dev take the draft-aware path, so draft
  // edits and unpublished posts render. No Suspense: draft mode disables
  // `use cache` entirely, so a boundary would always paint its fallback;
  // blocking keeps the previous page on screen, as editors expect.
  if (isDraftMode || DRAFTS_WITHOUT_SESSION) {
    return <BlogSlugInner params={params} />;
  }

  // Published render, with a real 404 — not a soft one streamed inside
  // Suspense.
  const { slug } = await params;
  const data = await getPublishedBlogPage(slug);

  if (!data) {
    notFound();
  }

  return <BlogPostContent data={data} />;
}

// Cached published fetch; a miss lets the caller return a real 404.
async function getPublishedBlogPage(slug: string) {
  "use cache";
  const slugString = `/blog/${slug}`;

  const { data } = await sanityFetch({
    query: queryBlogSlugPageData,
    params: { slug: slugString },
    perspective: "published",
    stega: false,
  });

  return data;
}

async function BlogSlugInner({
  params,
}: Readonly<{ params: Promise<BlogParams> }>) {
  const [{ slug }, { perspective, stega }] = await Promise.all([
    params,
    getDynamicFetchOptions(),
  ]);

  const data = await getDraftBlogPage({ slug, perspective, stega });

  if (!data) {
    notFound();
  }

  return <BlogPostContent data={data} />;
}

async function getDraftBlogPage({
  slug,
  perspective,
  stega,
}: BlogParams & DynamicFetchOptions) {
  "use cache";
  const slugString = `/blog/${slug}`;

  const { data } = await sanityFetch({
    query: queryBlogSlugPageData,
    params: { slug: slugString },
    perspective,
    stega,
  });

  return data;
}
