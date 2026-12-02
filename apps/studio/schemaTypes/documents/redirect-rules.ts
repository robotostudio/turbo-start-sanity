import { createSlugErrorValidator } from "@/utils/slug-validation";

export interface RedirectPair {
  source: string;
  destination: string;
}

// A whole segment like `:slug` is a Next.js placeholder. Anything else after
// a colon (`:slug*`, `/old:page`) makes Next's path matcher throw at deploy.
const PLACEHOLDER_SEGMENT = /^:[a-zA-Z][a-zA-Z0-9]*$/;
const PLACEHOLDER_STAND_IN = "placeholder";

const validateSlugPath = createSlugErrorValidator({ requireSlash: true });

function placeholdersOf(path: string): string[] {
  return path.split("/").filter((segment) => PLACEHOLDER_SEGMENT.test(segment));
}

/** Check a redirect path with the repo's slug rules, allowing `:name` segments. */
export function validateRedirectPath(path: string): string | true {
  const current = path
    .split("/")
    .map((segment) =>
      PLACEHOLDER_SEGMENT.test(segment) ? PLACEHOLDER_STAND_IN : segment
    )
    .join("/");
  return validateSlugPath({ current });
}

/** A destination may only use the placeholders its source defines. */
export function validateRedirectDestination(
  destination: string,
  source: string | undefined
): string | true {
  const pathError = validateRedirectPath(destination);
  if (pathError !== true) {
    return pathError;
  }
  const defined = new Set(placeholdersOf(source ?? ""));
  const missing = placeholdersOf(destination).find((p) => !defined.has(p));
  return missing
    ? `The source has no "${missing}" part, so the destination can't use it.`
    : true;
}

/** Each source may appear in only one redirect. */
export function isSourceTaken(
  source: string,
  existing: RedirectPair[]
): boolean {
  return existing.some((redirect) => redirect.source === source);
}

/**
 * Match a path against a redirect source, segment by segment, the way Next
 * does. A `:name` segment in the source matches any one segment and binds it.
 * A `:name` segment in the path stands for any value, so it matches too.
 * Returns the bindings, or null when the source does not match.
 */
function matchSource(path: string, source: string): Map<string, string> | null {
  const pathSegments = path.split("/");
  const sourceSegments = source.split("/");
  if (pathSegments.length !== sourceSegments.length) {
    return null;
  }
  const bindings = new Map<string, string>();
  for (const [index, segment] of sourceSegments.entries()) {
    const value = pathSegments[index] as string;
    if (PLACEHOLDER_SEGMENT.test(segment)) {
      bindings.set(segment, value);
    } else if (!(PLACEHOLDER_SEGMENT.test(value) || value === segment)) {
      return null;
    }
  }
  return bindings;
}

function fillPlaceholders(
  destination: string,
  bindings: Map<string, string>
): string {
  return destination
    .split("/")
    .map((segment) => bindings.get(segment) ?? segment)
    .join("/");
}

/**
 * Follow the existing redirects from the new destination. Returns the path
 * back to the new source when one exists, else null. Many sources sharing a
 * destination is fine; only a way back to the start is a loop.
 */
export function findRedirectLoop(
  redirect: RedirectPair,
  existing: RedirectPair[]
): string[] | null {
  const queue: string[][] = [[redirect.source, redirect.destination]];
  const seen = new Set<string>([redirect.destination]);
  while (queue.length > 0) {
    const route = queue.shift() as string[];
    const last = route.at(-1) as string;
    if (matchSource(last, redirect.source)) {
      return route;
    }
    for (const { source, destination } of existing) {
      const bindings = matchSource(last, source);
      const reached = bindings && fillPlaceholders(destination, bindings);
      if (reached && !seen.has(reached)) {
        seen.add(reached);
        queue.push([...route, reached]);
      }
    }
  }
  return null;
}
