import type { JSX } from "react";

// Every page's <main> carries this id, so the skip link always has a target.
// Heading slugs never hold "_", so no rich-text heading can take this id.
export const MAIN_CONTENT_ID = "main_content";

/** The first tab stop on every page: jumps a keyboard user past the navbar.
 * Off screen until focused, then pinned above the sticky navbar. */
export function SkipLink(): JSX.Element {
  return (
    <a
      className="sr-only focus-visible:not-sr-only focus-visible:fixed focus-visible:top-3 focus-visible:left-3 focus-visible:z-50 focus-visible:bg-foreground focus-visible:px-4 focus-visible:py-2 focus-visible:text-sm focus-visible:font-medium focus-visible:text-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground focus-visible:outline-dotted"
      href={`#${MAIN_CONTENT_ID}`}
    >
      Skip to content
    </a>
  );
}
