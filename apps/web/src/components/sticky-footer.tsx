"use client";

import { cn } from "@workspace/tailwind-config/utils";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReactNode, JSX, RefObject } from "react";

// Layout effect in the browser (measure before paint), plain effect on the
// server to avoid React's SSR "useLayoutEffect does nothing" warning.
const useIsomorphicLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;

// Scroll offset of the mark's first stroke, measured up from the bottom of the
// page — mirrors the `mark-frame` range start in globals.css.
const MARK_START = 320;

// Scroll px per ms past which the ~490px sequence crosses in under 400ms and
// the scrubbed build never reads. Set above a smooth-scrolled wheel notch.
const FAST_SCROLL = 1.2;

function rafThrottle(run: () => void) {
  let frame = 0;

  return {
    schedule: () => {
      if (!frame) {
        frame = requestAnimationFrame(() => {
          frame = 0;
          run();
        });
      }
    },
    cancel: () => cancelAnimationFrame(frame),
  };
}

/** Whether the footer fits the viewport, so it can pin; publishes
 * `--footer-height` while it does. */
function useFooterPinning(ref: RefObject<HTMLDivElement | null>): boolean {
  // Default to pinned so SSR and first paint agree (no relative→fixed hydration
  // flip / CLS). The effect only flips to in-flow when the footer is too tall.
  const [pinned, setPinned] = useState(true);
  const pinnedRef = useRef(true);

  useIsomorphicLayoutEffect(() => {
    const el = ref.current;

    if (!el) {
      return;
    }

    const root = document.documentElement;

    const update = () => {
      const height = el.offsetHeight;

      if (height === 0) {
        return;
      }

      const fits = height <= root.clientHeight - (pinnedRef.current ? 0 : 24);
      pinnedRef.current = fits;

      if (fits) {
        root.style.setProperty("--footer-height", `${height}px`);
      } else {
        root.style.removeProperty("--footer-height");
      }

      setPinned(fits);
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    window.addEventListener("resize", update);

    // oxlint-disable-next-line typescript/consistent-return -- a React effect returns a cleanup only once it subscribes; the bare early `return` is React's "nothing to clean up"
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
      root.style.removeProperty("--footer-height");
    };
  }, []);

  return pinned;
}

// A fixed element can't be scrolled into view, so a link tabbed to while the
// page still covers the footer would take focus out of sight. Scroll to the
// end, where the pinned footer is fully revealed. Keyboard focus only: a
// click focuses too, and must not jump the page.
function useRevealFocusedFooter(
  ref: RefObject<HTMLDivElement | null>,
  pinned: boolean,
): void {
  useEffect(() => {
    const el = ref.current;

    if (!pinned || !el) {
      return;
    }

    const reveal = (event: FocusEvent) => {
      if (
        !(event.target instanceof Element) ||
        !event.target.matches(":focus-visible")
      ) {
        return;
      }

      const root = document.documentElement;

      window.scrollTo({ top: root.scrollHeight, behavior: "instant" });
    };

    el.addEventListener("focusin", reveal);

    // oxlint-disable-next-line typescript/consistent-return -- a React effect returns a cleanup only once it subscribes; the bare early `return` is React's "nothing to clean up"
    return () => {
      el.removeEventListener("focusin", reveal);
    };
  }, [ref, pinned]);
}

// Real-time playback when the mark is crossed too fast to scrub, handed back
// on the way up. Pinned only — in flow the range uses the CSS fallback.
function useFastMarkPlayback(
  ref: RefObject<HTMLDivElement | null>,
  pinned: boolean,
): void {
  useEffect(() => {
    const el = ref.current;

    if (!pinned || !el) {
      return;
    }

    const root = document.documentElement;
    let lastY = window.scrollY;
    let lastAt = performance.now();

    const update = () => {
      const y = window.scrollY;
      const at = performance.now();

      const start =
        root.scrollHeight - root.clientHeight - el.offsetHeight + MARK_START;

      const speed = Math.abs(y - lastY) / Math.max(at - lastAt, 1);

      if (y < lastY) {
        delete root.dataset.markPlay;
      } else if (lastY < start && y >= start && speed > FAST_SCROLL) {
        // Only on the tick that crosses the first stroke, while nothing is
        // drawn: swapping mid-build would rewind a stroke already in place.
        root.dataset.markPlay = "fast";
      }

      lastY = y;
      lastAt = at;
    };

    const { schedule, cancel } = rafThrottle(update);
    window.addEventListener("scroll", schedule, { passive: true });

    // oxlint-disable-next-line typescript/consistent-return -- a React effect returns a cleanup only once it subscribes; the bare early `return` is React's "nothing to clean up"
    return () => {
      cancel();
      window.removeEventListener("scroll", schedule);
      delete root.dataset.markPlay;
    };
  }, [pinned, ref]);
}

/** Pinned behind the page content and revealed as it scrolls up, or in-flow
 * when too tall. Publishes `--footer-height` so content reserves space. */
export function StickyFooter({
  children,
}: Readonly<{ children: ReactNode }>): JSX.Element {
  const ref = useRef<HTMLDivElement>(null);
  const pinned = useFooterPinning(ref);
  useRevealFocusedFooter(ref, pinned);
  useFastMarkPlayback(ref, pinned);

  return (
    <div
      className={cn(
        pinned
          ? "fixed inset-x-0 bottom-0 z-0 transform-[translateZ(0)] footer-pinned before:absolute before:inset-x-0 before:bottom-full before:h-screen before:bg-background before:content-[''] after:absolute after:inset-x-0 after:top-full after:h-svh after:bg-accent-green after:content-[''] sm:flex sm:h-[calc(100svh-1.5rem)] sm:flex-col"
          : "relative z-10",
      )}
      ref={ref}
    >
      {children}
    </div>
  );
}
