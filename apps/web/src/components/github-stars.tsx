import { GithubIcon } from "@workspace/sanity-blocks/internal/icons";
import { sanitizeHref } from "@workspace/sanity-blocks/internal/safe-href";
import { cn } from "@workspace/tailwind-config/utils";
import type { JSX } from "react";

function formatStars(stars: number): string {
  if (stars < 1000) {
    return String(stars);
  }

  const thousands = stars / 1000;

  return `${thousands.toFixed(thousands < 10 ? 1 : 0)}k`;
}

export function GithubStars({
  className,
  gitHubUrl,
  stars,
}: Readonly<{
  className?: string;
  gitHubUrl?: string | null;
  stars?: number | null;
}>): JSX.Element | null {
  const href = sanitizeHref(gitHubUrl);

  // oxlint-disable-next-line roboto/no-long-missing-check -- 0 stars is a real count to show; only a missing count hides the link
  if (!href || stars === null || stars === undefined) {
    return null;
  }

  return (
    // The visible content is an icon plus a bare count, so the name has to say
    // what the link actually does — and that it leaves the tab.
    <a
      aria-label={`GitHub repository, ${formatStars(stars)} stars (opens in a new tab)`}
      className={cn(
        "focus-ring inline-flex h-8 items-center gap-2 rounded-full px-2 font-mono text-sm font-normal tracking-wide text-foreground uppercase group-data-[nav-on=dark]:text-white group-data-[nav-on=light]:text-zinc-900",
        className,
      )}
      href={href}
      rel="noopener noreferrer"
      target="_blank"
    >
      <GithubIcon className="size-[18px] shrink-0" />
      <span className="tabular-nums">{formatStars(stars)}</span>
    </a>
  );
}
