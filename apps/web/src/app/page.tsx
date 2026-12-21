import {
  DRAFTS_WITHOUT_SESSION,
  getDynamicFetchOptions,
  sanityFetch,
  sanityFetchMetadata,
} from "@workspace/sanity/live";
import type { DynamicFetchOptions } from "@workspace/sanity/live";
import { queryHomePageData, queryHomePageSeo } from "@workspace/sanity/query";
import type { Metadata } from "next";
import { draftMode } from "next/headers";
import type { JSX } from "react";

import { PageBuilderJsonLd } from "@/components/page-builder-json-ld";
import { PageHeading } from "@/components/page-heading";
import { PageBuilder } from "@/components/pagebuilder";
import { MAIN_CONTENT_ID } from "@/components/skip-link";
import { seoFromDocument } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  // Not awaited: seoFromDocument loads the site settings beside it.
  return seoFromDocument(fetchHomePageSeo(), { slug: "/" });
}

async function fetchHomePageSeo() {
  const { perspective } = await getDynamicFetchOptions();

  const { data } = await sanityFetchMetadata({
    query: queryHomePageSeo,
    perspective,
  });

  return data ?? {};
}

export default async function Page(): Promise<JSX.Element> {
  const { isEnabled: isDraftMode } = await draftMode();

  // Presentation sessions and local dev take the draft-aware path. No
  // Suspense: draft mode disables `use cache` entirely, so a boundary would
  // always paint its empty fallback; blocking keeps the previous page on
  // screen, as editors expect.
  if (isDraftMode || DRAFTS_WITHOUT_SESSION) {
    return <HomeContent />;
  }

  return <CachedHome perspective="published" stega={false} />;
}

async function HomeContent() {
  const { perspective, stega } = await getDynamicFetchOptions();

  return <CachedHome perspective={perspective} stega={stega} />;
}

async function CachedHome({ perspective, stega }: DynamicFetchOptions) {
  "use cache";

  const { data: homePageData } = await sanityFetch({
    query: queryHomePageData,
    perspective,
    stega,
  });

  if (!homePageData) {
    return (
      <main className="scroll-mt-16" id={MAIN_CONTENT_ID}>
        <p>No home page data</p>
      </main>
    );
  }

  const { _id, _type, pageBuilder, title } = homePageData;

  return (
    <>
      <PageBuilderJsonLd pageBuilder={pageBuilder} />
      <main className="-mt-16" id={MAIN_CONTENT_ID}>
        <PageHeading pageBuilder={pageBuilder ?? []} title={title} />
        <PageBuilder
          editable={stega}
          id={_id}
          pageBuilder={pageBuilder ?? []}
          type={_type}
        />
      </main>
    </>
  );
}
