import { env } from "@workspace/env/client";

export const getBaseUrl = (): string => {
  // Checked first: the Vercel vars below exist only on Vercel.
  if (env.NEXT_PUBLIC_SITE_URL) {
    return env.NEXT_PUBLIC_SITE_URL.replace(/\/$/u, "");
  }

  if (env.NEXT_PUBLIC_VERCEL_ENV === "production") {
    return env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL;
  }

  if (env.NEXT_PUBLIC_VERCEL_ENV === "preview") {
    return env.NEXT_PUBLIC_VERCEL_URL;
  }

  return "http://localhost:3000";
};

/** The site's own domain: its name when Settings has no site title. */
export const getSiteHost = (): string => new URL(getBaseUrl()).host;

/** The site's name: the Settings title on one line, else its domain. */
export const getSiteName = (siteTitle?: string | null): string =>
  (siteTitle || "").replaceAll(/\s+/gu, " ").trim() || getSiteHost();

export const capitalize = (str: string): string =>
  str.charAt(0).toUpperCase() + str.slice(1);

/**
 * Placeholder slug returned from `generateStaticParams` when no real paths
 * exist yet, so the dynamic route still prerenders a shell.
 */
export const PLACEHOLDER_SLUG = "__placeholder__";

/**
 * Formats an ISO date string as `Mon D, YYYY` (en-US). Returns `null` for
 * missing or unparseable values so callers can skip rendering.
 */
export function formatDate(value?: string | null): string | null {
  if (!value) {
    return null;
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  // UTC: the values are Sanity `date` fields (midnight UTC), and a fixed zone
  // keeps the server's and the browser's output the same.
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

type Response<T> = [T, undefined] | [undefined, string];

export async function handleErrors<T>(
  promise: Promise<T>,
): Promise<Response<T>> {
  try {
    const data = await promise;

    return [data, undefined];
  } catch (error) {
    return [
      undefined,
      error instanceof Error ? error.message : JSON.stringify(error),
    ];
  }
}

// Blog cards in the grid list on every page — the featured card on page 1 sits
// above these and is counted separately by the helpers below.
const BLOG_LIST_PAGE_SIZE = 9;

/** GROQ slice window `[start, end)` into the ordered blog list for a page. */
interface BlogPaginationRange {
  start: number;
  end: number;
}

export function getBlogPaginationRange(page: number): BlogPaginationRange {
  const start = Math.max(page - 1, 0) * BLOG_LIST_PAGE_SIZE;

  return { start, end: start + BLOG_LIST_PAGE_SIZE };
}

export interface PaginationMetadata {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  itemsPerPage: number;
}

/**
 * Derive pagination metadata for the blog index. `totalItems` counts list
 * documents only — the count query applies the same featured exclusion the list
 * query does, so featured posts never inflate the page count.
 */
export function calculateBlogPaginationMetadata(
  totalItems: number,
  currentPage: number,
): PaginationMetadata {
  const totalPages = Math.max(1, Math.ceil(totalItems / BLOG_LIST_PAGE_SIZE));

  return {
    currentPage,
    totalPages,
    totalItems,
    itemsPerPage: BLOG_LIST_PAGE_SIZE,
  };
}

/** Far beyond any real archive; bounds the Sanity slice a crafted `?page=`
 * can request and the per-page cache entries it can mint. */
const MAX_BLOG_PAGE = 1000;

/**
 * `?page=` as a 1-based page number, or `0` (no page) when present but not a
 * positive integer within bounds — a bogus URL that should 404, not alias
 * page 1. Lives here, not in `lib/blog-index`, so the proxy can import it
 * without pulling in the cached fetch.
 */
export function parseBlogPageParam(page: string | null | undefined): number {
  if (!page) {
    return 1;
  }

  const parsed = Number(page);

  return Number.isInteger(parsed) && parsed > 0 && parsed <= MAX_BLOG_PAGE
    ? parsed
    : 0;
}
