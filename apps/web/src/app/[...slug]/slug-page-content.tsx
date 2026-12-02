import type { QuerySlugPageDataResult } from "@workspace/sanity/types";
import type { JSX } from "react";

import { Breadcrumbs, BreadcrumbsJsonLd } from "@/components/breadcrumbs";
import { PageBuilderJsonLd } from "@/components/page-builder-json-ld";
import { PageBuilder } from "@/components/pagebuilder";
import { ancestorCrumbs } from "@/lib/breadcrumbs";

type SlugPageData = NonNullable<QuerySlugPageDataResult>;

export function SlugPageContent({
  pageData,
  slug,
}: Readonly<{ pageData: SlugPageData; slug: string[] }>): JSX.Element {
  const { title, pageBuilder, _id, _type } = pageData;

  if (!Array.isArray(pageBuilder) || pageBuilder.length === 0) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center p-4 text-center">
        <h1 className="mb-4 text-2xl font-semibold capitalize">{title}</h1>
        <p className="mb-6 text-muted-foreground">
          This page has no content blocks yet.
        </p>
      </div>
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
      <main className={hasLeadingHero ? "-mt-16" : undefined}>
        <PageBuilder id={_id} pageBuilder={pageBuilder} type={_type} />
      </main>
    </>
  );
}
