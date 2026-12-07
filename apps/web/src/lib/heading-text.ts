import { stegaClean } from "next-sanity";

/**
 * Whether a heading has text a reader can see. Visual Editing encodes
 * invisible characters into strings, so the check runs on the stega-cleaned,
 * trimmed value: an untitled or blank title must not render an empty heading.
 */
export function hasHeadingText(title: string | null | undefined): boolean {
  return Boolean(stegaClean(title || "").trim());
}
