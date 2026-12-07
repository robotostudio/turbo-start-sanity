"use client";

import type { TocHeading } from "@workspace/sanity-blocks/internal/table-of-contents";
import { cn } from "@workspace/tailwind-config/utils";
import { ChevronDown } from "lucide-react";
import type { MouseEvent, JSX } from "react";

import { ShareOptions } from "@/components/elements/share-options";
import {
  flattenHeadings,
  scrollBehavior,
  useActiveHeading,
} from "@/components/elements/use-active-heading";

interface TableOfContentProps {
  headings: TocHeading[];
  className?: string;
  shareTitle?: string;
  shareUrl?: string;
}

interface AnchorProps {
  readonly heading: TocHeading;
  readonly activeSlug: string | null;
  readonly onSelect: (slug: string) => void;
  readonly depth?: number;
  // Namespaces the anchor's own DOM id so the desktop and mobile trees can both
  // render without producing duplicate ids.
  readonly idPrefix?: string;
}

// Close animation duration plus the frames the page takes to settle around it —
// scrolling waits this long.
const DISCLOSURE_CLOSE_MS = 400;

// In-page anchors are rendered as native <a>, not next/link. next/link
// unconditionally preventDefaults hash clicks and defers the scroll to the
// App Router, whose hash handling races with hydration and intermittently
// no-ops — so a click during that window is swallowed (default suppressed,
// no scroll). A native anchor plus this synchronous handler always scrolls:
// before hydration the browser jumps natively, after hydration we scroll
// here, and the router is never involved.
function scrollToHeading(
  event: MouseEvent<HTMLAnchorElement>,
  slug: string,
  onSelect: (slug: string) => void,
) {
  const href = `#${slug}`;

  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  ) {
    return;
  }

  const target = document.querySelector(`#${CSS.escape(slug)}`);

  if (!target) {
    // Fall back to the browser's native hash navigation.
    return;
  }

  event.preventDefault();
  globalThis.history.pushState(null, "", href);
  const details = event.currentTarget.closest("details");

  if (details) {
    // Mobile: collapse the disclosure first, then scroll once its close
    // animation has settled. Scrolling immediately overshoots — the TOC
    // above the target shrinks mid-scroll, pulling the heading up and past
    // the viewport top.
    details.open = false;
    globalThis.setTimeout(() => {
      onSelect(slug);
      target.scrollIntoView({ behavior: scrollBehavior() });
    }, DISCLOSURE_CLOSE_MS);

    return;
  }

  onSelect(slug);
  target.scrollIntoView({ behavior: scrollBehavior() });
}

function TableOfContentAnchor({
  heading,
  activeSlug,
  onSelect,
  depth = 1,
  idPrefix = "",
}: AnchorProps) {
  const { slug, text, children, id } = heading;
  const href = `#${slug}`;
  const isActive = activeSlug === slug;

  return (
    <li className={cn(depth > 1 && "ml-3")}>
      <a
        aria-current={isActive ? "location" : undefined}
        className={cn(
          "block rounded-none px-2 py-1.5 text-base leading-6 tracking-[0.01em] outline-none focus-visible:[outline:2px_dotted_currentColor] focus-visible:[outline-offset:-3px]",
          isActive
            ? "bg-accent-green font-medium text-accent-green-foreground"
            : "text-muted-foreground hover:text-foreground",
        )}
        href={href}
        id={`${idPrefix}${id}`}
        onClick={(event) => scrollToHeading(event, slug, onSelect)}
      >
        {text}
      </a>

      {children.length > 0 && (
        <ul className="mt-1 flex flex-col gap-1">
          {children.map((child) => (
            <TableOfContentAnchor
              activeSlug={activeSlug}
              depth={depth + 1}
              heading={child}
              idPrefix={idPrefix}
              key={child.id}
              onSelect={onSelect}
            />
          ))}
        </ul>
      )}
    </li>
  );
}

export function TableOfContent({
  headings,
  className,
  shareTitle,
  shareUrl,
}: Readonly<TableOfContentProps>): JSX.Element | null {
  const { activeSlug, showClicked } = useActiveHeading(headings);

  if (headings.length === 0) {
    return null;
  }

  return (
    <div
      className={cn(
        "bg-grid-dots p-6 text-zinc-800 dark:text-zinc-50",
        className,
      )}
    >
      <aside
        aria-labelledby="toc-heading"
        className="flex flex-col gap-12 bg-background p-4"
      >
        <nav aria-labelledby="toc-heading">
          <p className="text-lg text-foreground" id="toc-heading">
            On this page
          </p>
          <ul className="mt-6 flex flex-col gap-2">
            {headings.map((heading) => (
              <TableOfContentAnchor
                activeSlug={activeSlug}
                heading={heading}
                key={heading.id}
                onSelect={showClicked}
              />
            ))}
          </ul>
        </nav>

        <ShareOptions shareUrl={shareUrl} title={shareTitle} />
      </aside>
    </div>
  );
}

/** The disclosure's summary: the current heading, or "On this page". */
function MobileTocSummary({ activeText }: Readonly<{ activeText?: string }>) {
  return (
    <summary className="focus-ring-inset flex cursor-pointer list-none items-center justify-between gap-2 bg-background px-4 py-3 text-lg text-foreground [&::-webkit-details-marker]:hidden">
      <span className="truncate">
        {activeText ? (
          <>
            <span className="sr-only">On this page: </span>
            {activeText}
          </>
        ) : (
          "On this page"
        )}
      </span>
      <ChevronDown
        aria-hidden="true"
        className="size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
      />
    </summary>
  );
}

export function MobileTableOfContent({
  headings,
  className,
  shareTitle,
  shareUrl,
}: Readonly<TableOfContentProps>): JSX.Element | null {
  const { activeSlug, showClicked } = useActiveHeading(headings);

  const activeText = flattenHeadings(headings).find(
    (heading) => heading.slug === activeSlug,
  )?.text;

  if (headings.length === 0) {
    return null;
  }

  return (
    <details
      className={cn(
        "group disclosure sticky top-0 z-30 bleed-x border-b border-border bg-background p-2.5 text-zinc-800 lg:hidden dark:text-zinc-50",
        className,
      )}
    >
      <MobileTocSummary activeText={activeText} />
      <div className="flex max-h-[60svh] flex-col gap-8 overflow-y-auto bg-background px-4 pb-4">
        <nav aria-label="On this page">
          <ul className="flex flex-col gap-2">
            {headings.map((heading) => (
              <TableOfContentAnchor
                activeSlug={activeSlug}
                heading={heading}
                idPrefix="mobile-"
                key={heading.id}
                onSelect={showClicked}
              />
            ))}
          </ul>
        </nav>
        <ShareOptions shareUrl={shareUrl} title={shareTitle} />
      </div>
    </details>
  );
}
