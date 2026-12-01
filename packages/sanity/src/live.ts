import { env } from "@workspace/env/server";
import { Logger } from "@workspace/logger";
import { cacheLife, cacheTag } from "next/cache";
import { cookies, draftMode } from "next/headers";
import type { QueryParams, StegaCleaned } from "next-sanity";
import {
  defineLive,
  type LivePerspective,
  resolvePerspectiveFromCookies,
} from "next-sanity/live";

import { client } from "./client";

// Placeholder tokens (not `sk…`) would 401 every request, so treat them as unset.
const readToken = env.SANITY_API_READ_TOKEN.startsWith("sk")
  ? env.SANITY_API_READ_TOKEN
  : false;

/** Learn more: https://github.com/sanity-io/next-sanity?tab=readme-ov-file#1-configure-definelive */
const { sanityFetch: liveFetch, SanityLive } = defineLive({
  client,
  // Required for showing draft content when the Sanity Presentation Tool is used, or to enable the Vercel Toolbar Edit Mode
  serverToken: readToken,
  // Required for stand-alone live previews, the token is only shared to the browser if it's a valid Next.js Draft Mode session
  browserToken: readToken,
  strict: true,
});

export { SanityLive };

const EMPTY_RESULT_REVALIDATE_SECONDS = 10;

const logger = new Logger("SanityLive");
const warnedQueries = new Set<string>();

type LiveFetchOptions<Q extends string> = Parameters<typeof liveFetch<Q>>[0];
type LiveFetchResult<Q extends string> = Awaited<
  ReturnType<typeof liveFetch<Q>>
>;

/** `sanityFetch` with the query's sync tags registered on the surrounding
 * `'use cache'` entry. next-sanity only tags the underlying `fetch`, and under
 * `cacheComponents` that never reaches the cache entry — so `updateTag()` from
 * `<SanityLive>` had nothing to invalidate and Presentation served stale HTML.
 * Done here, not per boundary, so a new cached read can't forget.
 *
 * `data` is also unbranded back to the plain TypeGen shape. next-sanity 13.3
 * brands result strings as `StegaString` unless `stega` is the literal `false`,
 * and every call here passes a runtime boolean. Unbranding is type-level only —
 * the strings still carry stega characters at runtime, exactly as before 13.3.
 * The alternative is widening every block prop in `@workspace/sanity-blocks` to
 * `StegaCleaned | StegaBranded`; do that if a literal comparison ever needs the
 * compiler's help, and keep using `stegaClean` at the comparison itself.
 *
 * Call it inside a `'use cache'` function. `cacheTag` and `cacheLife` throw
 * anywhere else (a plain Server Component, route handler or Server Action); in
 * that case this warns once per query and still returns the result, but the
 * read is neither cached nor tagged. */
export const sanityFetch = async <const Q extends string>(
  options: LiveFetchOptions<Q>
): Promise<
  Omit<LiveFetchResult<Q>, "data"> & {
    data: StegaCleaned<LiveFetchResult<Q>["data"]>;
  }
> => {
  const result = await liveFetch(options);
  try {
    if (result.tags.length > 0) {
      cacheTag(...result.tags);
    }
    if (result.data === null || result.data === undefined) {
      cacheLife({ revalidate: EMPTY_RESULT_REVALIDATE_SECONDS });
    }
  } catch (error) {
    // Outside a cache scope there is no entry to tag: the read is just uncached.
    if (!warnedQueries.has(options.query)) {
      warnedQueries.add(options.query);
      logger.warn(
        'sanityFetch was called outside a "use cache" scope, so this read is not cached or tagged',
        { query: options.query, error }
      );
    }
  }
  return result as Omit<LiveFetchResult<Q>, "data"> & {
    data: StegaCleaned<LiveFetchResult<Q>["data"]>;
  };
};

export interface DynamicFetchOptions {
  perspective: LivePerspective;
  stega: boolean;
}

const PUBLISHED_FETCH_OPTIONS: DynamicFetchOptions = {
  perspective: "published",
  stega: false,
};

const DRAFTS_FETCH_OPTIONS: DynamicFetchOptions = {
  perspective: "drafts",
  stega: false,
};

/**
 * Serve drafts to a request that carries no Presentation session. Local dev
 * only: anywhere the URL is publicly reachable this would hand unpublished
 * content to anyone who can load the page.
 */
export const DRAFTS_WITHOUT_SESSION =
  process.env.NODE_ENV === "development" && readToken !== false;

/**
 * Resolves perspective/stega outside any `'use cache'` boundary (reads
 * draftMode/cookies).
 *
 * Drafts may render in any environment — including production — but only for a
 * request holding a draft-mode session. `/api/presentation-draft` is the only
 * way to obtain one and it validates a Sanity preview secret, so an anonymous
 * request still resolves to published content and renders statically.
 * Gating on the session rather than on the environment is what lets the
 * deployed Studio's Presentation tool preview the production site.
 */
export async function getDynamicFetchOptions(): Promise<DynamicFetchOptions> {
  const { isEnabled: isDraftMode } = await draftMode();
  if (!isDraftMode) {
    return DRAFTS_WITHOUT_SESSION
      ? DRAFTS_FETCH_OPTIONS
      : PUBLISHED_FETCH_OPTIONS;
  }

  const jar = await cookies();
  const perspective = await resolvePerspectiveFromCookies({ cookies: jar });
  return { perspective: perspective ?? "drafts", stega: true };
}

/**
 * Perspective/stega for a page route's inner (post-Suspense) component. Must be
 * called outside any `'use cache'` boundary (reads draftMode).
 */
export async function resolvePageFetchOptions(): Promise<DynamicFetchOptions> {
  return getDynamicFetchOptions();
}

/** For usage within `generateStaticParams` only. */
export async function sanityFetchStaticParams<
  const QueryString extends string,
>({ query, params = {} }: { query: QueryString; params?: QueryParams }) {
  "use cache";
  const { data } = await sanityFetch({
    query,
    params,
    perspective: "published",
    stega: false,
  });
  return { data };
}

/** For `generateMetadata`, `sitemap.ts`, `robots.ts`, etc. (no stega; pass perspective). */
export async function sanityFetchMetadata<const QueryString extends string>({
  query,
  params = {},
  perspective,
}: {
  query: QueryString;
  params?: QueryParams;
  perspective: LivePerspective;
}) {
  "use cache";
  const { data } = await sanityFetch({
    query,
    params,
    perspective,
    stega: false,
  });
  return { data };
}
