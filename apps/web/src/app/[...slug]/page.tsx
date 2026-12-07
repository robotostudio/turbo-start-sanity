import { Logger } from "@workspace/logger";
import {
  DRAFTS_WITHOUT_SESSION,
  type DynamicFetchOptions,
  getDynamicFetchOptions,
  sanityFetch,
  sanityFetchMetadata,
  sanityFetchStaticParams,
} from "@workspace/sanity/live";
import { querySlugPageData, querySlugPagePaths } from "@workspace/sanity/query";
import type { Metadata } from "next";
import { draftMode } from "next/headers";
import { notFound } from "next/navigation";

import {
  ancestorCrumbs,
  Breadcrumbs,
  BreadcrumbsJsonLd,
} from "@/components/breadcrumbs";
import { PageBuilderJsonLd } from "@/components/page-builder-json-ld";
import { PageHeading } from "@/components/page-heading";
import { PageBuilder } from "@/components/pagebuilder";
import { MAIN_CONTENT_ID } from "@/components/skip-link";
import { seoFromDocument } from "@/lib/seo";
import { PLACEHOLDER_SLUG } from "@/utils";

export const ensureStatic = "navigation";
// next dev logs an "instant" insight on draft navigations: expected, as the
// draft path blocks on purpose. No instant = false here (see 71e18fa5).

const logger = new Logger("PageSlug");

type SlugParams = { slug: string[] };

export async function generateStaticParams() {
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
  const { data: pageData } = await sanityFetchMetadata({
    query: querySlugPageData,
    params: { slug: slugString },
    perspective,
  });

  return seoFromDocument(pageData, { slug: slugString });
}

export default async function SlugPage({
  params,
}: Readonly<{ params: Promise<SlugParams> }>) {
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

type SlugPageData = NonNullable<
  Awaited<ReturnType<typeof getPublishedSlugPage>>
>;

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

function SlugPageContent({
  pageData,
  slug,
  editable,
}: Readonly<{ pageData: SlugPageData; slug: string[]; editable: boolean }>) {
  const { title, pageBuilder, _id, _type } = pageData ?? {};

  if (!Array.isArray(pageBuilder) || pageBuilder.length === 0) {
    return (
      <main
        className="flex min-h-[50vh] scroll-mt-16 flex-col items-center justify-center p-4 text-center"
        id={MAIN_CONTENT_ID}
      >
        <h1 className="mb-4 font-semibold text-2xl capitalize">{title}</h1>
        <p className="mb-6 text-muted-foreground">
          This page has no content blocks yet.
        </p>
      </main>
    );
  }

  const hasLeadingHero = pageBuilder[0]?._type === "hero";
  // Every ancestor segment, so /a/b/c reads Home / A / B / C.
  const crumbs = [...ancestorCrumbs(slug), { label: title }];

  return (
    <>
      <PageBuilderJsonLd pageBuilder={pageBuilder} />
      {/* A leading hero is pulled under the navbar, so the visible bar would
          collide with it — but the trail still belongs in the structured data. */}
      {hasLeadingHero ? (
        <BreadcrumbsJsonLd crumbs={crumbs} />
      ) : (
        <Breadcrumbs crumbs={crumbs} />
      )}
      <main
        className={hasLeadingHero ? "-mt-16" : "scroll-mt-16"}
        id={MAIN_CONTENT_ID}
      >
        <PageHeading pageBuilder={pageBuilder} title={title} />
        <PageBuilder
          editable={editable}
          id={_id}
          pageBuilder={pageBuilder}
          type={_type}
        />
      </main>
    </>
  );
}
