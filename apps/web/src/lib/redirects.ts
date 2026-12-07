import { stringify } from "node:querystring";

import { Logger } from "@workspace/logger";
import type { QueryRedirectsResult } from "@workspace/sanity/types";
// Private Next APIs, so `redirects()` and the `.md` route use Next's own
// rules. next is pinned exactly; next-config.test.ts and the Markdown
// route.test.ts run these real helpers and fail on an upgrade that moves them.
import {
  getPathMatch,
  type PatchMatcher,
} from "next/dist/shared/lib/router/utils/path-match";
import { prepareDestination } from "next/dist/shared/lib/router/utils/prepare-destination";
import { safePathToRegexp } from "next/dist/shared/lib/router/utils/route-match-utils";

/**
 * Sanity redirects, read the way Next reads `redirects()`: `source` is a
 * path-to-regexp pattern, matched case-insensitively against a path with no
 * trailing slash. next.config.ts and the Markdown route both go through here,
 * so a redirect behaves the same for a page and for its `.md`.
 */
export type SiteRedirect = QueryRedirectsResult[number];

const logger = new Logger("Redirects");
const BASE = "https://n";

// A custom regex group (`(...)`, `{...}`, `\`) in a source runs editor-written
// regex on every `.md` lookup, where `(a+)+` can stall the server. The Studio
// forbids these characters too; `:name`, `:name*`, `:name+`, `:name?` stay.
const REGEX_GROUP = /[(){}\\]/;

/** Next's options for a `redirects()` source (build-custom-route.js). */
const matcherOf = (source: string) =>
  getPathMatch(source, { strict: true, removeUnnamedParams: true });

/** Named params a path pattern declares; throws when Next can't parse it. */
function paramsOf(pattern: string): Set<string | number> {
  const keys: { name: string | number }[] = [];
  safePathToRegexp(pattern, keys);
  return new Set(keys.map((key) => key.name));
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
  if (REGEX_GROUP.test(source)) {
    return "source uses a custom regex group";
  }
  let target: URL;
  try {
    target = new URL(destination, BASE);
  } catch {
    return "destination is not a path on this site";
  }
  if (
    !destination.startsWith("/") ||
    target.origin !== BASE ||
    target.pathname.startsWith("//")
  ) {
    return "destination is not a path on this site";
  }
  try {
    // Next builds the source with plain path-to-regexp; this throws where it
    // would fail the build.
    matcherOf(source);
    const sourceParams = paramsOf(source);
    // Next reads params from the destination's path and hash, not its query.
    const missing = [...paramsOf(`${target.pathname}${target.hash}`)].filter(
      (name) => typeof name === "number" || !sourceParams.has(name)
    );
    return missing.length > 0
      ? `destination uses params the source lacks (${missing.join(", ")})`
      : null;
  } catch {
    return "source or destination is not a valid route pattern";
  }
}

/** The redirects that are safe to hand to Next; logs each one it drops. */
export function safeRedirects(redirects: SiteRedirect[]): SiteRedirect[] {
  return redirects.filter((redirect) => {
    const problem = problemWith(redirect);
    if (problem) {
      logger.warn(
        `Skipped redirect ${redirect.source} -> ${redirect.destination}: ${problem}`
      );
    }
    return problem === null;
  });
}

// ponytail: one entry per redirect this instance has seen, never evicted;
// bounded by the dataset's redirect count.
const matchers = new Map<string, PatchMatcher | null>();

/** The checked, compiled matcher for a redirect; null when it is unsafe. */
function cachedMatcher(redirect: SiteRedirect): PatchMatcher | null {
  const key = `${redirect.source}\n${redirect.destination}`;
  let matcher = matchers.get(key);
  if (matcher === undefined) {
    matcher = problemWith(redirect) ? null : matcherOf(redirect.source);
    matchers.set(key, matcher);
  }
  return matcher;
}

/**
 * The first redirect whose source matches `path` (no trailing slash), with
 * the destination's params filled in as Next fills them.
 */
export function matchRedirect(
  redirects: SiteRedirect[],
  path: string
): { destination: string; permanent: boolean } | null {
  for (const redirect of redirects) {
    const params = cachedMatcher(redirect)?.(path);
    if (params) {
      const { parsedDestination: to } = prepareDestination({
        appendParamsToQuery: false,
        destination: redirect.destination,
        params,
        query: {},
      });
      // As Next's stringifyQuery: destination values go out as they are
      // (path params arrive percent-encoded already).
      const query = stringify(to.query, undefined, undefined, {
        encodeURIComponent: (value: string) => value,
      });
      return {
        destination: `${to.pathname}${query ? `?${query}` : ""}${to.hash}`,
        permanent: redirect.permanent,
      };
    }
  }
  return null;
}
