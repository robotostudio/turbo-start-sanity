import type { QuerySlugPageDataResult } from "@workspace/sanity/types";
import type { JSX } from "react";

import { Breadcrumbs, BreadcrumbsJsonLd } from "@/components/breadcrumbs";
import { PageBuilderJsonLd } from "@/components/page-builder-json-ld";
import { PageHeading } from "@/components/page-heading";
import { PageBuilder } from "@/components/pagebuilder";
import { MAIN_CONTENT_ID } from "@/components/skip-link";
import { ancestorCrumbs } from "@/lib/breadcrumbs";

type SlugPageData = NonNullable<QuerySlugPageDataResult>;

export function SlugPageContent({
  pageData,
  slug,
  editable,
}: Readonly<{
  pageData: SlugPageData;
  slug: string[];
  editable: boolean;
}>): JSX.Element {
  const { title, pageBuilder, _id, _type } = pageData;

  if (!Array.isArray(pageBuilder) || pageBuilder.length === 0) {
    return (
      <main
        className="flex min-h-[50vh] scroll-mt-16 flex-col items-center justify-center p-4 text-center"
        id={MAIN_CONTENT_ID}
      >
        <h1 className="mb-4 text-2xl font-semibold capitalize">{title}</h1>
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
