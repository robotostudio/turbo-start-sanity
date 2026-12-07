"use client";

import type { TocHeading } from "@workspace/sanity-blocks/internal/table-of-contents";
import { useEffect, useRef, useState } from "react";
import type { Dispatch, RefObject, SetStateAction } from "react";

// The y-offset a heading must pass to count as current. Matches the headings'
// own scroll-margin-top (`prose-headings:scroll-m-24`), so a heading reached by
// clicking the TOC is active the moment it lands rather than one item behind.
const READING_LINE = 96;

// `scrollIntoView` is sub-pixel while the scroll offset is rounded, so exact
// comparison misses by a fraction and credits the heading above.
const READING_LINE_SLACK = 2;

const SCROLL_SETTLE_MS = 150;

export function flattenHeadings(headings: TocHeading[]): TocHeading[] {
  return headings.flatMap((heading) => [
    heading,
    ...flattenHeadings(heading.children),
  ]);
}

/** The last heading above the reading line, or the last one at the page end. */
function headingAtReadingLine(elements: Element[]): Element | undefined {
  // The last heading can't always reach the line — there isn't necessarily
  // a viewport of content beneath it.
  const atBottom =
    window.innerHeight + window.scrollY >=
    document.documentElement.scrollHeight - 2;

  return atBottom
    ? elements.at(-1)
    : elements.findLast(
        (element) =>
          element.getBoundingClientRect().top <=
          READING_LINE + READING_LINE_SLACK,
      );
}

/** Runs `onScrollEnd` once scrolling settles; returns the cleanup. */
function watchScrollEnd(onScrollEnd: () => void): () => void {
  let settleTimer: ReturnType<typeof setTimeout> | 0 = 0;

  const onScroll = () => {
    globalThis.clearTimeout(settleTimer);
    settleTimer = globalThis.setTimeout(onScrollEnd, SCROLL_SETTLE_MS);
  };

  const hasScrollEnd = "onscrollend" in globalThis;
  const settledEvent = hasScrollEnd ? "scrollend" : "scroll";
  const onSettled = hasScrollEnd ? onScrollEnd : onScroll;
  globalThis.addEventListener(settledEvent, onSettled, { passive: true });

  return () => {
    globalThis.clearTimeout(settleTimer);
    globalThis.removeEventListener(settledEvent, onSettled);
  };
}

/**
 * The slugs joined into `slugKey`. A page with no headings joins to `""`, which
 * splits to `[""]`, and `querySelector("#")` throws on it.
 */
export function headingSlugs(slugKey: string): string[] {
  return slugKey.split("|").filter(Boolean);
}

/** Keeps `activeSlug` on the heading at the reading line while the page scrolls. */
function useTrackActiveHeading(
  slugKey: string,
  clickedSlug: RefObject<string | null>,
  setActiveSlug: Dispatch<SetStateAction<string | null>>,
) {
  useEffect(() => {
    const elements = headingSlugs(slugKey).flatMap(
      (slug) => document.querySelector(`#${CSS.escape(slug)}`) ?? [],
    );

    if (elements.length === 0) {
      return;
    }

    const updateActiveHeading = () => {
      if (clickedSlug.current) {
        return;
      }

      setActiveSlug(headingAtReadingLine(elements)?.id ?? null);
    };

    let frame = 0;

    const scheduleUpdate = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(updateActiveHeading);
    };

    const onScrollEnd = () => {
      clickedSlug.current = null;
      scheduleUpdate();
    };

    const observer = new IntersectionObserver(scheduleUpdate, {
      root: document,
      rootMargin: `-${READING_LINE}px 0px 0px 0px`,
    });

    for (const element of elements) {
      observer.observe(element);
    }

    const stopWatchingScrollEnd = watchScrollEnd(onScrollEnd);

    // oxlint-disable-next-line typescript/consistent-return -- a React effect returns a cleanup only once it subscribes; the bare early `return` is React's "nothing to clean up"
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      stopWatchingScrollEnd();
    };
  }, [slugKey, clickedSlug, setActiveSlug]);
}

interface ActiveHeading {
  activeSlug: string | null;
  /** Marks a clicked heading active until the scroll it starts settles. */
  showClicked: (slug: string) => void;
}

export function useActiveHeading(headings: TocHeading[]): ActiveHeading {
  const [activeSlug, setActiveSlug] = useState<string | null>(null);
  const clickedSlug = useRef<string | null>(null);

  const slugKey = flattenHeadings(headings)
    .map((heading) => heading.slug)
    .join("|");

  useTrackActiveHeading(slugKey, clickedSlug, setActiveSlug);

  const showClicked = (slug: string) => {
    clickedSlug.current = slug;
    setActiveSlug(slug);
    const clickedAtY = window.scrollY;
    globalThis.setTimeout(() => {
      if (window.scrollY === clickedAtY && clickedSlug.current === slug) {
        clickedSlug.current = null;
      }
    }, SCROLL_SETTLE_MS);
  };

  return { activeSlug, showClicked };
}

/**
 * Reduced motion jumps straight to the heading instead of gliding there.
 * `instant`, not `auto`: `auto` defers to the page's CSS `scroll-behavior`.
 */
export function scrollBehavior(): ScrollBehavior {
  return globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches
    ? "instant"
    : "smooth";
}
