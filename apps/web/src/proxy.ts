import { Logger } from "@workspace/logger";
import { client } from "@workspace/sanity/client";
import { queryBlogListTotal } from "@workspace/sanity/query";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { normalizeMarkdownPath, prefersMarkdown } from "@/lib/markdown-path";
import { calculateBlogPaginationMetadata, parseBlogPageParam } from "@/utils";

/** Query params the Markdown route honours — blog index pagination + filter. */
const FORWARDED_PARAMS = ["page", "category"] as const;

const logger = new Logger("Proxy");

/**
 * A slug no page has, so the `[...slug]` route answers a rewrite to it with a
 * real 404. Not `/_not-found`: Vercel serves that prerendered route as a
 * static file with a 200.
 */
const NOT_FOUND_PATH = "/__not-found__";

/**
 * Whether `/blog?page=` names a page that does not exist. Decided here because
 * `/blog` is a prerendered shell: it commits a 200 before the page's own
 * `notFound()` can run, which leaves a soft 404.
 */
async function isDeadBlogPage(request: NextRequest): Promise<boolean> {
  const { searchParams } = request.nextUrl;
  const page = parseBlogPageParam(searchParams.get("page"));

  // A repeated `?page=` reaches the page as an array, which it 404s on.
  if (!page || searchParams.getAll("page").length > 1) {
    return true;
  }

  // Page 1 always exists.
  if (page === 1) {
    return false;
  }

  // A repeated `?category=` reaches the page as an array that matches no
  // post, so every page past the first is dead.
  if (searchParams.getAll("category").length > 1) {
    return true;
  }

  // A draft preview can hold more pages than the published count below knows
  // about, so the page decides for itself. Local dev renders drafts with no
  // session (`DRAFTS_WITHOUT_SESSION` in `@workspace/sanity/live`), so it
  // skips the count too.
  if (
    request.cookies.has("__prerender_bypass") ||
    // oxlint-disable-next-line node/no-process-env -- NODE_ENV is the build mode Next inlines, not app config; proxy.test.ts flips it with vi.stubEnv, which the parsed @workspace/env value never sees
    process.env.NODE_ENV === "development"
  ) {
    return false;
  }

  try {
    const total = await client.fetch(
      queryBlogListTotal,
      { category: searchParams.get("category") || "" },
      { signal: AbortSignal.timeout(2000) },
    );

    return page > calculateBlogPaginationMetadata(total, page).totalPages;
  } catch (error) {
    // Fail open: the page still renders its own soft 404.
    logger.warn("Blog page count failed, falling back to a soft 404", error);

    return false;
  }
}

/** HTML requests pass through, except a dead blog page. The Markdown route
 * answers its own 404s. */
async function htmlResponse(request: NextRequest): Promise<NextResponse> {
  if (request.nextUrl.pathname === "/blog" && (await isDeadBlogPage(request))) {
    const url = request.nextUrl.clone();
    url.pathname = NOT_FOUND_PATH;
    url.search = "";

    return NextResponse.rewrite(url);
  }

  return NextResponse.next();
}

/**
 * Content negotiation for Markdown: a `.md` URL or `Accept: text/markdown` is
 * rewritten to the `/api/markdown` route handler; everything else passes through.
 * The Markdown route sets `Vary: Accept` so a shared cache never serves Markdown
 * to a browser; App Router HTML pages can't carry it (Next owns that header), so
 * the `.md` suffix is the cache-safe surface.
 */
export async function proxy(request: NextRequest): Promise<NextResponse> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return NextResponse.next();
  }

  const { pathname, searchParams } = request.nextUrl;

  // A blank `?q=` redirects; no `q` at all must not, or `/blog` loops.
  if (
    pathname === "/blog" &&
    searchParams.has("q") &&
    !searchParams.get("q")?.trim()
  ) {
    const url = request.nextUrl.clone();
    url.searchParams.delete("q");

    return NextResponse.redirect(url);
  }

  const hasMdSuffix = pathname.endsWith(".md");

  const wantsMarkdown =
    hasMdSuffix || prefersMarkdown(request.headers.get("accept") || "");

  if (!wantsMarkdown) {
    return htmlResponse(request);
  }

  const rawPath = hasMdSuffix ? pathname.slice(0, -3) : pathname;

  // Header negotiation: skip asset files (e.g. a `.png` with a broad Accept).
  const lastSegment = rawPath.split("/").pop() || "";

  if (!hasMdSuffix && lastSegment.includes(".")) {
    return NextResponse.next();
  }

  const contentPath = normalizeMarkdownPath(rawPath);

  // Forwarded as headers: a rewrite's query params aren't reliably visible on
  // `request.url` downstream. Percent-encoded because a query param can hold
  // newlines and control bytes, which a header value cannot.
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-markdown-path", encodeURIComponent(contentPath));

  for (const param of FORWARDED_PARAMS) {
    const value = request.nextUrl.searchParams.get(param);

    // Set-or-delete, so a client-sent `x-markdown-page` can never outrank the
    // URL the request actually asked for.
    if (value) {
      requestHeaders.set(`x-markdown-${param}`, encodeURIComponent(value));
    } else {
      requestHeaders.delete(`x-markdown-${param}`);
    }
  }

  // The incoming query string rides along untouched as the headers' fallback.
  const url = request.nextUrl.clone();
  url.pathname = "/api/markdown";
  url.searchParams.set("path", contentPath);

  return NextResponse.rewrite(url, { request: { headers: requestHeaders } });
}

export const config = {
  matcher: ["/((?!api/|_next/|robots.txt|sitemap.xml|llms[.]txt).*)"],
};
