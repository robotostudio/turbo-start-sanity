import { Logger } from "@workspace/logger";
import { getPathMatch } from "next/dist/shared/lib/router/utils/path-match";
import { prepareDestination } from "next/dist/shared/lib/router/utils/prepare-destination";
import { safePathToRegexp } from "next/dist/shared/lib/router/utils/route-match-utils";

/**
 * Sanity redirects, read the way Next reads `redirects()`: `source` is a
 * path-to-regexp pattern, matched case-insensitively against a path with no
 * trailing slash. next.config.ts and the Markdown route both go through here,
 * so a redirect behaves the same for a page and for its `.md`.
 */
export type SiteRedirect = {
  source: string;
  destination: string;
  permanent: boolean;
};

const logger = new Logger("Redirects");
const BASE = "http://n";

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
 * or send a visitor off this site; null when it is safe to ship. A
 * destination must resolve to this origin: `//evil.com`, `/\evil.com` and
 * absolute URLs do not.
 */
function problemWith({ source, destination }: SiteRedirect): string | null {
  if (!source.startsWith("/")) {
    return "source does not start with /";
  }
  let target: URL;
  try {
    target = new URL(destination, BASE);
  } catch {
    return "destination is not a path on this site";
  }
  if (!destination.startsWith("/") || target.origin !== BASE) {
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

/**
 * The first redirect whose source matches `path` (no trailing slash), with
 * the destination's params filled in as Next fills them.
 */
export function matchRedirect(
  redirects: SiteRedirect[],
  path: string
): { destination: string; permanent: boolean } | null {
  for (const redirect of redirects) {
    if (problemWith(redirect)) {
      continue;
    }
    const params = matcherOf(redirect.source)(path);
    if (params) {
      const { parsedDestination: to } = prepareDestination({
        appendParamsToQuery: false,
        destination: redirect.destination,
        params,
        query: {},
      });
      // Next rebuilds the query from `to.query`, encoding each value; the raw
      // `to.search` would let an `&` or `#` in a param split it.
      const query = new URLSearchParams();
      for (const [key, value] of Object.entries(to.query)) {
        for (const item of [value].flat()) {
          query.append(key, String(item));
        }
      }
      const search = query.size > 0 ? `?${query}` : "";
      return {
        destination: `${to.pathname}${search}${to.hash}`,
        permanent: redirect.permanent,
      };
    }
  }
  return null;
}
