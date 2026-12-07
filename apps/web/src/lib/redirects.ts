import { stringify } from "node:querystring";
import { format } from "node:url";

import { Logger } from "@workspace/logger";
import type { QueryRedirectsResult } from "@workspace/sanity/types";
// Private Next APIs, so `redirects()` and the `.md` route use Next's own
// rules. next is pinned exactly; next-config.test.ts and the Markdown
// route.test.ts run these real helpers and fail on an upgrade that moves them.
import { tryToParsePath } from "next/dist/lib/try-to-parse-path";
import { getPathMatch } from "next/dist/shared/lib/router/utils/path-match";
import type { PatchMatcher } from "next/dist/shared/lib/router/utils/path-match";
import { prepareDestination } from "next/dist/shared/lib/router/utils/prepare-destination";

/**
 * Sanity redirects, read the way Next reads `redirects()`: `source` is a
 * path-to-regexp pattern, matched case-insensitively against a path with no
 * trailing slash. next.config.ts and the Markdown route both go through here,
 * so a redirect behaves the same for a page and for its `.md`.
 */
export type SiteRedirect = QueryRedirectsResult[number];

const logger = new Logger("Redirects");

const BASE = "https://n";

// A regex group (`(...)`, `{...}`, `\`) or a repeat (`*`, `+`, `?`) in a
// source runs backtracking regex on every `.md` lookup: `(a+)+`, or ten
// `/:pN*` segments, stalls the server for seconds. A repeat can also match
// nothing, so `/:x*/evil.com` can become `//evil.com`. The Studio forbids
// these characters too; plain `:name` params stay.
const PATTERN_SYNTAX = /[(){}\\*+?]/u;

/** Next's options for a `redirects()` source (build-custom-route.js). */
const matcherOf = (source: string) =>
  getPathMatch(source, { strict: true, removeUnnamedParams: true });

/** Param names of a path pattern, parsed as Next's checkCustomRoutes does;
 * null when Next can't parse it (which fails the build). */
function paramsOf(pattern: string, handleUrl = false): Set<unknown> | null {
  const parsed = tryToParsePath(pattern, { handleUrl });

  // Next sets `error` whenever it could not parse the pattern.
  if ("error" in parsed || !parsed.tokens) {
    return null;
  }

  // Next's compiled path-to-regexp ships no types: a token is a literal
  // string or a key object with a `name`.
  const tokens: readonly unknown[] = parsed.tokens;

  return new Set(
    tokens.flatMap((token) =>
      token instanceof Object && "name" in token ? [token.name] : [],
    ),
  );
}

/**
 * Why Next would refuse this redirect at build (it fails the whole build),
 * or why it is unsafe; null when it is safe to ship. A destination must
 * resolve to a path on this origin: `//evil.com`, `/\evil.com`, `/.//evil.com`
 * and absolute URLs do not.
 */
function problemWith({ source, destination }: SiteRedirect): string | null {
  if (!source.startsWith("/")) {
    return "source does not start with /";
  }

  if (PATTERN_SYNTAX.test(source)) {
    return "source uses regex or repeat syntax; use plain :name params";
  }

  const target = URL.parse(destination, BASE);

  if (
    !target ||
    !destination.startsWith("/") ||
    target.origin !== BASE ||
    target.pathname.startsWith("//")
  ) {
    return "destination is not a path on this site";
  }

  try {
    // Next compiles the source with plain path-to-regexp too (no fallback
    // for adjacent params); this throws where that would fail the build.
    matcherOf(source);
  } catch {
    return "source is not a valid route pattern";
  }

  const sourceParams = paramsOf(source);
  // Next reads params from the destination's path and hash, not its query.
  const destinationParams = paramsOf(destination, true);

  if (!(sourceParams && destinationParams)) {
    return "source or destination is not a valid route pattern";
  }

  const missing = [...destinationParams].filter(
    // An unnamed group's name is its index.
    (name) => Number.isInteger(name) || !sourceParams.has(name),
  );

  return missing.length > 0
    ? `destination uses params the source lacks (${missing.join(", ")})`
    : null;
}

/** `/a?q#h` -> `/a.md?q#h`; `/` -> `/index.md`. */
function toMarkdownPath(url: string): string {
  const end = url.search(/[?#]/u);
  const path = end === -1 ? url : url.slice(0, end);
  const rest = end === -1 ? "" : url.slice(end);

  return `${path === "/" ? "/index" : path}.md${rest}`;
}

/**
 * The redirects that are safe to hand to Next, each behind a `.md` twin;
 * logs each one it drops. Next runs these before the proxy hands a `.md` URL
 * to the Markdown route, and a source ending in `:param` would otherwise
 * catch `post.md` itself and send it to the HTML page.
 */
export function safeRedirects(redirects: SiteRedirect[]): SiteRedirect[] {
  return checkedRedirects(redirects).flatMap((redirect) => {
    const twin = {
      ...redirect,
      source: toMarkdownPath(redirect.source),
      destination: toMarkdownPath(redirect.destination),
    };

    return problemWith(twin) ? [redirect] : [twin, redirect];
  });
}

function checkedRedirects(redirects: SiteRedirect[]): SiteRedirect[] {
  return redirects.filter((redirect) => {
    const problem = problemWith(redirect);

    if (problem) {
      logger.warn(
        `Skipped redirect ${redirect.source} -> ${redirect.destination}: ${problem}`,
      );
    }

    return !problem;
  });
}

// ponytail: one entry per redirect this instance has seen, never evicted;
// bounded by the dataset's redirect count.
const matchers = new Map<string, PatchMatcher | null>();

/** The checked, compiled matcher for a redirect; null when it is unsafe. */
function cachedMatcher(redirect: SiteRedirect): PatchMatcher | null {
  const key = `${redirect.source}\n${redirect.destination}`;

  if (!matchers.has(key)) {
    matchers.set(
      key,
      problemWith(redirect) ? null : matcherOf(redirect.source),
    );
  }

  return matchers.get(key) ?? null;
}

/**
 * The first redirect whose source matches `path` (no trailing slash), with
 * the destination's params filled in as Next fills them.
 */
export function matchRedirect(
  redirects: SiteRedirect[],
  path: string,
): { destination: string; permanent: boolean } | null {
  for (const redirect of redirects) {
    const params = cachedMatcher(redirect)?.(path);

    if (params instanceof Object) {
      const { parsedDestination: to } = prepareDestination({
        appendParamsToQuery: false,
        destination: redirect.destination,
        params,
        query: {},
      });

      // As Next's stringifyQuery: destination values go out as they are
      // (path params arrive percent-encoded already).
      const search = stringify(to.query, undefined, undefined, {
        encodeURIComponent: (value: string) => value,
      });

      // format() encodes a `#` left in the query, as Next's router does.
      return {
        destination: format({
          pathname: to.pathname || "/",
          search,
          hash: to.hash,
        }),
        permanent: redirect.permanent,
      };
    }
  }

  return null;
}
