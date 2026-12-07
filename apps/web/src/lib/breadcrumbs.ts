export interface Crumb {
  readonly label?: string | null;
  readonly href?: string;
}

/** Turns a slug segment into a human label: `pd-blowers` -> `Pd Blowers`. */
function humanizeSegment(segment: string): string {
  return segment
    .split("-")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

/** Ancestor crumbs for a nested slug, excluding the page itself. */
export function ancestorCrumbs(segments: readonly string[]): Crumb[] {
  const crumbs: Crumb[] = [{ label: "Home", href: "/" }];
  let path = "";

  for (const segment of segments.slice(0, -1)) {
    path += `/${segment}`;
    crumbs.push({ label: humanizeSegment(segment), href: path });
  }

  return crumbs;
}
