import { Logger } from "@workspace/logger";
import { getDynamicFetchOptions } from "@workspace/sanity/live";
import type { DynamicFetchOptions } from "@workspace/sanity/live";

import { buildMarkdown, findRedirect } from "@/app/api/markdown/build-markdown";
import type { BlogIndexQuery } from "@/app/api/markdown/build-markdown";
import { normalizeMarkdownPath } from "@/lib/markdown-path";

const logger = new Logger("MarkdownRoute");

async function resolveFetchOptions(): Promise<DynamicFetchOptions> {
  // Match the page routes' draft/published resolution. stega stays off: its
  // invisible metadata characters would end up inside the copied Markdown.
  return { ...(await getDynamicFetchOptions()), stega: false };
}

/**
 * Reads a value the proxy forwarded. The `x-markdown-*` header wins — a
 * rewrite's query params aren't reliably visible on `request.url` downstream;
 * the URL is the fallback for a direct hit on this route. Header values are
 * percent-encoded; a malformed one (hand-rolled request) passes through as-is.
 */
function readForwarded(
  request: Request,
  url: URL,
  name: string,
): string | null {
  const header = request.headers.get(`x-markdown-${name}`);

  if (!header) {
    return url.searchParams.get(name);
  }

  try {
    return decodeURIComponent(header);
  } catch {
    return header;
  }
}

/** The Markdown representation's own URL (`.md` suffix, `/` → `/index.md`)
 * plus the params that shaped this doc, for `Content-Location`. */
function representationOf(path: string, query: BlogIndexQuery): string {
  const mdPath = path === "/" ? "/index.md" : `${path}.md`;
  const params = new URLSearchParams();

  if (query.page) {
    params.set("page", query.page);
  }

  if (query.category) {
    params.set("category", query.category);
  }

  const search = params.toString();

  return search ? `${mdPath}?${search}` : mdPath;
}

/** A plain-text answer: an error or a 404. */
function plainText(body: string, status: number): Response {
  return new Response(body, {
    status,
    headers: {
      "content-type": "text/plain; charset=utf-8",
      vary: "Accept",
      "x-content-type-options": "nosniff",
    },
  });
}

function upstreamFailed(): Response {
  return plainText("Upstream content fetch failed\n", 503);
}

function markdownResponse(
  markdown: string,
  contentLocation: string,
  isDraft: boolean,
): Response {
  return new Response(markdown, {
    status: 200,
    headers: {
      "content-type": "text/markdown; charset=utf-8",
      vary: "Accept",
      "content-location": contentLocation,
      "x-robots-tag": "noindex, nofollow",
      "x-content-type-options": "nosniff",
      "cache-control": isDraft
        ? "private, no-store"
        : "public, s-maxage=60, stale-while-revalidate=300",
    },
  });
}

/** A redirect from `path` to its target's `.md`, when one ends on this site. */
async function redirectResponse(
  request: Request,
  path: string,
): Promise<Response | null> {
  const redirect = await findRedirect(path);

  if (!redirect) {
    return null;
  }

  const requestUrl = new URL(request.url);
  const target = new URL(redirect.destination, requestUrl);

  if (target.origin !== requestUrl.origin) {
    return null;
  }

  const normalized = normalizeMarkdownPath(target.pathname);
  target.pathname = normalized === "/" ? "/index.md" : `${normalized}.md`;

  return new Response(null, {
    status: redirect.permanent ? 308 : 307,
    headers: {
      location: target.toString(),
      vary: "Accept",
      "x-content-type-options": "nosniff",
    },
  });
}

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);

  const path = normalizeMarkdownPath(
    readForwarded(request, url, "path") || "/",
  );

  const query: BlogIndexQuery = {
    page: readForwarded(request, url, "page"),
    category: readForwarded(request, url, "category"),
  };

  const options = await resolveFetchOptions();
  const isDraft = options.perspective !== "published";

  let markdown: string | null = null;

  try {
    markdown = await buildMarkdown(path, query, options);
  } catch (error) {
    logger.error("Markdown build failed", error);

    return upstreamFailed();
  }

  if (markdown) {
    return markdownResponse(markdown, representationOf(path, query), isDraft);
  }

  try {
    const redirect = await redirectResponse(request, path);

    if (redirect) {
      return redirect;
    }
  } catch (error) {
    logger.error("Redirect lookup failed", error);

    return upstreamFailed();
  }

  return plainText(`Not found: ${representationOf(path, query)}\n`, 404);
}
