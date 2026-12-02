import slugify from "slugify";

const HEADING_STYLES = new Set(["h1", "h2", "h3", "h4", "h5", "h6"]);

// Used when a heading holds no letter or digit at all, an emoji say.
const FALLBACK_SLUG = "heading";

export interface HeadingBlock {
  _type: string;
  _key?: string | null;
  style?: string | null;
  children?: readonly unknown[] | null;
}

/** Each heading's slug in a document, by block `_key`. */
export type HeadingSlugs = ReadonlyMap<string, string>;

function textOf(child: unknown): string {
  if (typeof child !== "object" || child === null || !("text" in child)) {
    return "";
  }
  const { text } = child as { text?: unknown };
  return typeof text === "string" ? text : "";
}

/**
 * The single source of truth for heading anchors.
 *
 * The rich-text renderer stamps this on every heading as its DOM `id`, and the
 * table of contents builds its `#hash` links from it. Both must agree: a
 * heading holding a bolded or linked word arrives as several Portable Text
 * spans, so joining them any other way (with spaces, say) yields a link that
 * points at nothing.
 */
export function headingChildrenToSlug(
  children: readonly unknown[] | null | undefined
): string {
  if (!children) {
    return "";
  }
  return headingTextToSlug(children.map(textOf).join(""));
}

/**
 * Keeps any script's letters, digits and combining marks. slugify still
 * transliterates what its charmap knows (Cyrillic, Arabic, accented Latin), so
 * an ASCII heading gets the same slug it always had and a CJK one keeps its
 * own characters instead of losing all of them.
 */
export function headingTextToSlug(text: string): string {
  return slugify(text.trim(), {
    lower: true,
    remove: /[^\p{L}\p{M}\p{N} ]/gu,
  });
}

/**
 * Gives every heading in one document a unique slug, in document order: the
 * first heading keeps its plain slug, and later ones with the same slug get
 * `-1`, `-2` and so on, skipping any slug another heading already holds. The
 * renderer and the table of contents both read this one map, so a link to a
 * repeated heading lands on that heading and not on the first one.
 */
export function getHeadingSlugs(
  blocks: readonly HeadingBlock[] | null | undefined
): HeadingSlugs {
  const slugs = new Map<string, string>();
  const used = new Set<string>();
  const nextSuffix = new Map<string, number>();

  for (const block of blocks ?? []) {
    if (
      block._type !== "block" ||
      !HEADING_STYLES.has(block.style ?? "") ||
      !block._key
    ) {
      continue;
    }
    const base = headingChildrenToSlug(block.children) || FALLBACK_SLUG;
    let suffix = nextSuffix.get(base) ?? 0;
    let slug = suffix === 0 ? base : `${base}-${suffix}`;
    while (used.has(slug)) {
      suffix += 1;
      slug = `${base}-${suffix}`;
    }
    nextSuffix.set(base, suffix + 1);
    used.add(slug);
    slugs.set(block._key, slug);
  }

  return slugs;
}

/**
 * One heading's slug. A block with no `_key` has nothing to look it up by, so
 * it gets its plain slug, deduped against nothing.
 */
export function headingSlug(slugs: HeadingSlugs, block: HeadingBlock): string {
  return (
    (block._key && slugs.get(block._key)) ||
    headingChildrenToSlug(block.children) ||
    FALLBACK_SLUG
  );
}
