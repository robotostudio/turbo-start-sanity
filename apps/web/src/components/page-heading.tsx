import type { JSX } from "react";

import { pageHeadingText } from "@/lib/page-heading";
import type { PageBuilderBlock } from "@/types";

/**
 * The page's one `<h1>` when no leading hero supplies it, so screen readers
 * and search engines always find the page title. Visually hidden, so the
 * layout is unchanged and each block's own heading stays the first thing a
 * sighted visitor reads.
 */
export function PageHeading({
  title,
  pageBuilder,
}: Readonly<{
  title?: string | null;
  pageBuilder: readonly PageBuilderBlock[];
}>): JSX.Element | null {
  const text = pageHeadingText(title, pageBuilder);

  return text ? <h1 className="sr-only">{text}</h1> : null;
}
