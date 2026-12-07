import { sanityFetch } from "@workspace/sanity/live";
import type { DynamicFetchOptions } from "@workspace/sanity/live";
import { queryBlogIndexPage } from "@workspace/sanity/query";
import type { QueryBlogIndexPageResult } from "@workspace/sanity/types";

import { getBlogPaginationRange } from "@/utils";

/**
 * The whole blog index page in one cached fetch, shared by the HTML and
 * Markdown routes.
 */
export async function fetchBlogIndexPage({
  currentPage,
  category,
  perspective,
  stega,
}: {
  currentPage: number;
  category: string;
} & DynamicFetchOptions): Promise<QueryBlogIndexPageResult> {
  "use cache";
  const { start, end } = getBlogPaginationRange(currentPage);

  const { data } = await sanityFetch({
    query: queryBlogIndexPage,
    params: { start, end, category },
    perspective,
    stega,
  });

  return data;
}

export type BlogIndexPageData = NonNullable<
  Awaited<ReturnType<typeof fetchBlogIndexPage>>
>;
