import { sanityFetch } from "@workspace/sanity/live";
import type { DynamicFetchOptions } from "@workspace/sanity/live";
import {
  queryAllBlogDataForSearch,
  queryBlogSlugPageData,
  queryHomePageData,
  queryRedirects,
  querySlugPageData,
} from "@workspace/sanity/query";

import { fetchBlogIndexPage } from "@/lib/blog-index";
import {
  blogIndexToMarkdown,
  blogPostToMarkdown,
  pageToMarkdown,
} from "@/lib/markdown";
import { calculateBlogPaginationMetadata, parseBlogPageParam } from "@/utils";

const PUBLISHED: DynamicFetchOptions = {
  perspective: "published",
  stega: false,
};

async function fetchHome(options: DynamicFetchOptions) {
  "use cache";

  const { data } = await sanityFetch({
    query: queryHomePageData,
    ...options,
  });

  return data;
}

async function fetchPage(slug: string, options: DynamicFetchOptions) {
  "use cache";

  const { data } = await sanityFetch({
    query: querySlugPageData,
    params: { slug },
    ...options,
  });

  return data;
}

async function fetchBlogPost(slug: string, options: DynamicFetchOptions) {
  "use cache";

  const { data } = await sanityFetch({
    query: queryBlogSlugPageData,
    params: { slug },
    ...options,
  });

  return data;
}

async function fetchAllBlogPosts(options: DynamicFetchOptions) {
  "use cache";

  const { data } = await sanityFetch({
    query: queryAllBlogDataForSearch,
    ...options,
  });

  return data;
}

async function fetchRedirects() {
  "use cache";
  const { data } = await sanityFetch({ query: queryRedirects, ...PUBLISHED });

  return data;
}

/** The blog index's `?page`/`?category`, as forwarded by the proxy. */
export interface BlogIndexQuery {
  page: string | null;
  category: string | null;
}

/**
 * One page of the blog index, matching what `/blog?page=…&category=…` renders,
 * off the same cached fetch as the HTML route. Featured posts lead page 1
 * (the query keeps them out of the list; an active category drops them),
 * followed by the grid, both newest first.
 */
async function buildBlogIndexPageMarkdown(
  query: BlogIndexQuery,
  options: DynamicFetchOptions,
): Promise<string | null> {
  const currentPage = parseBlogPageParam(query.page);

  if (!currentPage) {
    return null;
  }

  const data = await fetchBlogIndexPage({
    currentPage,
    category: query.category || "",
    ...options,
  });

  if (!data) {
    return null;
  }

  const { totalPages } = calculateBlogPaginationMetadata(
    data.total,
    currentPage,
  );

  // Past the last page is a dead URL, not an empty document. `totalPages`
  // floors at 1, so page 1 of an empty category still renders.
  if (currentPage > totalPages) {
    return null;
  }

  const featured = currentPage === 1 ? data.featuredBlogs : [];

  return blogIndexToMarkdown(data, [...featured, ...data.blogs]);
}

async function buildBlogIndexMarkdown(
  query: BlogIndexQuery,
  options: DynamicFetchOptions,
): Promise<string | null> {
  // Bare `/blog.md` is the whole corpus in one document, so LLM consumers get
  // every post in a single fetch; `page`/`category` request a slice instead.
  if (query.page || query.category) {
    return buildBlogIndexPageMarkdown(query, options);
  }

  // Page 1's cache entry doubles as the index document; its post slice is
  // ignored in favour of the full corpus.
  const [index, posts] = await Promise.all([
    fetchBlogIndexPage({ currentPage: 1, category: "", ...options }),
    fetchAllBlogPosts(options),
  ]);

  return index ? blogIndexToMarkdown(index, posts) : null;
}

export async function buildMarkdown(
  path: string,
  query: BlogIndexQuery,
  options: DynamicFetchOptions,
): Promise<string | null> {
  const segments = path.split("/").filter(Boolean);

  if (segments.length === 0) {
    const data = await fetchHome(options);

    return data ? pageToMarkdown(data) : null;
  }

  if (segments[0] === "blog") {
    if (segments.length === 1) {
      return buildBlogIndexMarkdown(query, options);
    }

    const data = await fetchBlogPost(path, options);

    return data ? blogPostToMarkdown(data) : null;
  }

  const data = await fetchPage(path, options);

  return data ? pageToMarkdown(data) : null;
}

export async function findRedirect(
  path: string,
): Promise<{ destination: string; permanent: boolean } | null> {
  const data = await fetchRedirects();
  const match = data.find((redirect) => redirect.source === path);

  return match
    ? { destination: match.destination, permanent: match.permanent }
    : null;
}
