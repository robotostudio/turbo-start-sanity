import slugify from "slugify";

const HEADING_STYLES = new Set(["h1", "h2", "h3", "h4", "h5", "h6"]);

// Used when a heading holds no letter or digit at all, an emoji say.
const FALLBACK_SLUG = "heading";

/** A heading's child: a span carries `text`; anything else adds nothing. */
export interface HeadingChild {
  _type: string;
  text?: string | null;
}

export interface HeadingBlock {
  _type: string;
  _key?: string | null;
  style?: string | null;
  children?: readonly HeadingChild[] | null;
}

/** Each heading's slug in a document, by block `_key`. */
export type HeadingSlugs = ReadonlyMap<string, string>;

function textOf(child: HeadingChild): string {
  return child.text || "";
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
  children: readonly HeadingChild[] | null | undefined,
): string {
  if (!children) {
    return "";
  }

  return headingTextToSlug(children.map(textOf).join(""));
}

/**
 * Keeps any script's letters, digits and the marks that combine with them
 * (Devanagari vowel signs, say). slugify still transliterates what its charmap
 * knows (Cyrillic, Arabic, accented Latin), so an ASCII heading gets the same
 * slug it always had and a CJK one keeps its own characters instead of losing
 * all of them. Variation selectors are marks too, but they only style the
 * emoji before them (the U+FE0F in "❤️"), so they go with the emoji. Any
 * space character (the full-width U+3000 in CJK text, a no-break space)
 * becomes a dash; a line break or tab is still dropped, so existing anchors
 * keep their slug. slugify adds one UTF-16 unit at a time and runs `remove`
 * after each, so characters outside the BMP (CJK Extension B, math letters)
 * are lost.
 */
export function headingTextToSlug(text: string): string {
  return slugify(text.trim(), {
    lower: true,
    remove: /[^\p{L}\p{Mn}\p{Mc}\p{N}\p{Zs}]|[\uFE00-\uFE0F]/gu,
  });
}

/**
 * Gives every heading in one document a unique slug. A heading keeps its plain
 * slug when it is the first to have it; a repeat gets `-1`, `-2` and so on,
 * skipping any slug another heading has as its plain one, so a real "Intro 1"
 * is never renamed for a second "Intro". Headings with no text of their own
 * take the fallback last, so they never push a heading titled "Heading" off
 * its slug. The renderer and the table of contents both read this one map, so
 * a link to a repeated heading lands on that heading and not on the first.
 */
export function getHeadingSlugs(
  blocks: readonly HeadingBlock[] | null | undefined,
): HeadingSlugs {
  const headings = (blocks ?? []).flatMap((block) => {
    if (
      block._type !== "block" ||
      !HEADING_STYLES.has(block.style || "") ||
      !block._key
    ) {
      return [];
    }

    const base = headingChildrenToSlug(block.children);

    return [{ key: block._key, base: base || FALLBACK_SLUG, named: !!base }];
  });

  const ordered = [
    ...headings.filter((heading) => heading.named),
    ...headings.filter((heading) => !heading.named),
  ];

  const reserved = new Set(ordered.map((heading) => heading.base));
  const used = new Set<string>();
  const nextSuffix = new Map<string, number>();
  const slugs = new Map<string, string>();

  for (const { key, base } of ordered) {
    let slug = base;

    if (used.has(base)) {
      let suffix = nextSuffix.get(base) ?? 1;
      slug = `${base}-${suffix}`;

      while (used.has(slug) || reserved.has(slug)) {
        suffix += 1;
        slug = `${base}-${suffix}`;
      }

      nextSuffix.set(base, suffix + 1);
    }

    used.add(slug);
    slugs.set(key, slug);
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
