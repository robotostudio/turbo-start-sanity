import { createSlugErrorValidator } from "@/utils/slug-validation";

export interface RedirectPair {
  source: string;
  destination: string;
}

// Next reads these as route patterns, not text: `?`, `*` and `+` stop the
// build, and `:`, `(`, `)`, `{`, `}` quietly match other URLs than the one
// typed. See https://nextjs.org/docs/messages/invalid-route-source
const PATTERN_CHARACTERS = /[:()*+?{}]/;

const validateSlugPath = createSlugErrorValidator({ requireSlash: true });

/**
 * A source may be any old URL path (`.html`, capitals, underscores), as long
 * as Next can match it as plain text.
 */
export function validateRedirectSource(source: string): string | true {
  if (!source.startsWith("/")) {
    return "The URL must start with a forward slash (/)";
  }
  for (const mark of ["?", "#"]) {
    if (source.includes(mark)) {
      return `Leave out the ${mark} and everything after it. Redirects match the page address only.`;
    }
  }
  // The site drops a trailing slash before redirects run, so it never matches.
  if (source.length > 1 && source.endsWith("/")) {
    return "Leave off the / at the end";
  }
  const character = source.match(PATTERN_CHARACTERS)?.[0];
  return character
    ? `The URL can't contain "${character}". Remove it or replace it with a hyphen.`
    : true;
}

/** A destination is a page on this site, so it follows the slug rules. */
export function validateRedirectDestination(
  destination: string
): string | true {
  return validateSlugPath({ current: destination });
}

// Next matches redirect sources without regard to case.
function samePath(a: string, b: string): boolean {
  return a.toLowerCase() === b.toLowerCase();
}

/** Each source may appear in only one redirect. */
export function isSourceTaken(
  source: string,
  existing: RedirectPair[]
): boolean {
  return existing.some((redirect) => samePath(redirect.source, source));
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
  const seen = new Set<string>([redirect.destination.toLowerCase()]);
  while (queue.length > 0) {
    const route = queue.shift() as string[];
    const last = route.at(-1) as string;
    if (samePath(last, redirect.source)) {
      return route;
    }
    for (const { source, destination } of existing) {
      const key = destination.toLowerCase();
      if (samePath(source, last) && !seen.has(key)) {
        seen.add(key);
        queue.push([...route, destination]);
      }
    }
  }
  return null;
}
