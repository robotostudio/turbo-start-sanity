import { Logger } from "@workspace/logger";
import { stegaClean } from "next-sanity";

const ALLOWED_PROTOCOLS = new Set(["http:", "https:", "mailto:", "tel:"]);

export function isSafeHref(href: string): boolean {
  // The same relative forms the Studio's `isValidUrl` accepts.
  if (href.startsWith("/") || href.startsWith("#") || href.startsWith("?")) {
    return true;
  }
  try {
    return ALLOWED_PROTOCOLS.has(new URL(href).protocol);
  } catch {
    return false;
  }
}

/**
 * The href an editor typed, if it is safe to render as a link. A bare `#`
 * (the GROQ fallback for a link with no target) goes nowhere, so it counts as
 * no link too.
 */
export function sanitizeHref(
  href?: string | null | undefined
): string | undefined {
  const trimmed = href?.trim();
  // stegaClean: in a preview an external "#" arrives with stega appended.
  if (!trimmed || stegaClean(trimmed) === "#") {
    return undefined;
  }
  return isSafeHref(trimmed) ? trimmed : undefined;
}

/** The links that have a safe href, each with that href. */
export function withSafeHrefs<T extends { href?: string | null }>(
  links: T[] | null | undefined
): (T & { href: string })[] {
  return (links ?? []).flatMap((link) => {
    const href = sanitizeHref(link.href);
    return href ? [{ ...link, href }] : [];
  });
}

const logger = new Logger("SafeHref");
// ponytail: grows by one entry per distinct broken link for the life of the
// process; bounded by the content, so no eviction.
const loggedDrops = new Set<string>();

/**
 * For a link `sanitizeHref` dropped: logs it once per process, and says whether
 * to show the editor a "Link Broken" hint. Only a preview shows it. Stega is on
 * exactly in draft mode, and the link text is not on stega's denylist, so the
 * words arrive encoded there and no draft flag has to be threaded down.
 */
export function showBrokenLinkHint(
  href: string | null | undefined,
  text: string | null | undefined
): boolean {
  // Server only: a client render would repeat it in every visitor's console.
  // Once per link: the navbar renders on every request. The words say which
  // link it is, since the href is "#" for every GROQ fallback.
  const label = stegaClean(text) ?? "";
  const target = JSON.stringify(href?.slice(0, 200));
  const key = `${target}|${label}`;
  if (typeof window === "undefined" && !loggedDrops.has(key)) {
    loggedDrops.add(key);
    logger.warn(`Dropped "${label}": ${target}`);
  }
  return Boolean(text) && stegaClean(text) !== text;
}

/**
 * Narrow a caller-supplied redirect target to a same-origin path, or `/`.
 * Stricter than `isSafeHref`, which allows external URLs on purpose.
 *
 * Resolves against `base` and compares origins rather than pattern-matching the
 * string, because the set of inputs that escape is larger than it looks: the URL
 * parser strips tab, LF and CR, so `/%09/evil.com` arrives as `/<TAB>/evil.com`
 * and leaves the browser as `//evil.com`. Delegating to the same parser the
 * browser uses covers those without enumerating them.
 */
export function internalPathOnly(
  path: string | null | undefined,
  base: string | URL
): string {
  if (!path) {
    return "/";
  }
  try {
    const baseUrl = new URL(base);
    const target = new URL(path, baseUrl);
    return target.origin === baseUrl.origin
      ? `${target.pathname}${target.search}${target.hash}`
      : "/";
  } catch {
    return "/";
  }
}
