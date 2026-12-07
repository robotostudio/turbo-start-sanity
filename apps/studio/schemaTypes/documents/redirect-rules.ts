import { createSlugErrorValidator } from "@/utils/slug-validation";

export interface RedirectPair {
  source: string;
  destination: string;
}

// Next reads these as route patterns, not text: `?`, `*` and `+` stop the
// build, and `:`, `(`, `)`, `{`, `}` and `\` (an escape) quietly match other
// URLs than the one typed.
// See https://nextjs.org/docs/messages/invalid-route-source
const PATTERN_CHARACTERS = /[:()*+?{}\\]/u;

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

  const character = PATTERN_CHARACTERS.exec(source)?.[0];

  return character
    ? `The URL can't contain "${character}". Remove it or replace it with a hyphen.`
    : true;
}

/** A destination is a page on this site, so it follows the slug rules. */
export function validateRedirectDestination(
  destination: string,
): string | true {
  return validateSlugPath({ current: destination });
}

// Every other redirect, without this document's own draft, published and
// release copies.
const OTHER_REDIRECTS_FILTER = `_type == "redirect" && !(_id in [$draft, $published]) && !sanity::versionOf($published)`;

/**
 * How many other redirects start from `$source`. Inactive ones count too:
 * turning one back on would clash. Next matches sources without regard to
 * case, so the comparison ignores it as well.
 */
export const SOURCE_TAKEN_QUERY = `count(*[${OTHER_REDIRECTS_FILTER} && lower(source.current) == lower($source)])`;

// What Next serves once this redirect goes live: published redirects, with
// this redirect's release (`$release`, empty outside one) laid over them. A
// release version marked for unpublishing hides its published copy and
// counts as gone. Drafts and other releases go live on their own and re-run
// the check then.
const LIVE_WITH_RELEASE_FILTER = `((!(_id in path("drafts.**")) && !(_id in path("versions.**")) && count(*[_id == "versions." + $release + "." + ^._id]) == 0) || ($release != "" && _id in path("versions." + $release + ".**") && !(_system.delete == true)))`;

/**
 * Every other redirect that will be active alongside this one. Only active
 * ones reach Next, so only they can form a loop; turning one back on re-runs
 * the check on it.
 */
export const ACTIVE_REDIRECTS_QUERY = `*[${OTHER_REDIRECTS_FILTER} && ${LIVE_WITH_RELEASE_FILTER} && status == "active" && defined(source.current) && defined(destination.current)]{ "source": source.current, "destination": destination.current }`;

// Next matches redirect sources without regard to case.
function samePath(a: string, b: string): boolean {
  return a.toLowerCase() === b.toLowerCase();
}

/**
 * Follow the existing redirects from the new destination. Returns the path
 * back to the new source when one exists, else null. Many sources sharing a
 * destination is fine; only a way back to the start is a loop.
 */
export function findRedirectLoop(
  redirect: RedirectPair,
  existing: RedirectPair[],
): string[] | null {
  const queue: string[][] = [[redirect.source, redirect.destination]];
  const seen = new Set<string>([redirect.destination.toLowerCase()]);

  // Each route holds the source and at least one destination, so its last
  // entry is always a path.
  for (let route = queue.shift(); route; route = queue.shift()) {
    const last = route.at(-1) || "";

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
