import type { PageBuilderBlock } from "@/types";

/**
 * The text a page must render as its own `<h1>`, or `null` when it needs
 * none. A titled hero or split hero in first position renders the page's
 * `<h1>` itself; every other block titles itself with an `<h2>`, so without
 * this the page would have no `<h1>` at all.
 */
export function pageHeadingText(
  title: string | null | undefined,
  pageBuilder: readonly PageBuilderBlock[],
): string | null {
  const [first] = pageBuilder;

  const leadsWithHeading =
    (first?._type === "hero" || first?._type === "heroSplit") &&
    Boolean(first.title);

  return title && !leadsWithHeading ? title : null;
}
