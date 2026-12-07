"use client";

import type { RefObject } from "react";
import { useEffect } from "react";

const BAR_MIDDLE = 32;

// Stamps the section's contrast on a link, or clears it when no section covers
// it. Compared first so an unchanged value never touches the DOM.
function applyContrast(el: HTMLElement, value: string) {
  if ((el.dataset.navOn || "") === value) {
    return;
  }

  if (value) {
    el.dataset.navOn = value;
  } else {
    delete el.dataset.navOn;
  }
}

// Reads every rect before the first write: a write between two reads forces a
// fresh layout for each link.
function paint(header: HTMLElement, behindBar: Map<HTMLElement, DOMRect>) {
  const items = header.querySelectorAll<HTMLElement>("[data-nav-adaptive]");

  const placed = Array.from(items, (item) => {
    const rect = item.getBoundingClientRect();

    return { item, middle: rect.left + rect.width / 2 };
  });

  for (const { item, middle } of placed) {
    let value = "";

    for (const [section, sectionRect] of behindBar) {
      if (sectionRect.left < middle && sectionRect.right > middle) {
        value = section.dataset.navContrast || "";
      }
    }

    applyContrast(item, value);
  }
}

function trackSections(
  entries: IntersectionObserverEntry[],
  behindBar: Map<HTMLElement, DOMRect>,
) {
  for (const entry of entries) {
    const section = entry.target;

    if (!(section instanceof HTMLElement)) {
      continue;
    }

    if (entry.isIntersecting) {
      behindBar.set(section, entry.boundingClientRect);
    } else {
      behindBar.delete(section);
    }
  }
}

/** Watches the sections behind the bar's middle; returns the cleanup. */
function watchContrast(header: HTMLElement): () => void {
  const behindBar = new Map<HTMLElement, DOMRect>();

  const onIntersect = (entries: IntersectionObserverEntry[]) => {
    trackSections(entries, behindBar);
    paint(header, behindBar);
  };

  // Null until the first `watchBarMiddle` below.
  let intersections: IntersectionObserver | null = null;

  const observeSections = () => {
    for (const section of document.querySelectorAll("[data-nav-contrast]")) {
      intersections?.observe(section);
    }
  };

  const watchBarMiddle = () => {
    intersections?.disconnect();
    behindBar.clear();
    const below = window.innerHeight - BAR_MIDDLE - 1;
    intersections = new IntersectionObserver(onIntersect, {
      root: document,
      rootMargin: `-${BAR_MIDDLE}px 0px -${below}px 0px`,
    });
    observeSections();
  };

  watchBarMiddle();
  const mutations = new MutationObserver(observeSections);
  mutations.observe(document.body, { childList: true, subtree: true });
  window.addEventListener("resize", watchBarMiddle);

  return () => {
    intersections?.disconnect();
    mutations.disconnect();
    window.removeEventListener("resize", watchBarMiddle);
  };
}

// Section-aware contrast: sections that read dark or bright regardless of
// theme carry data-nav-contrast="dark|light". While one sits behind the middle
// of the bar, its value is stamped on each link so they can invert instantly.
export function useNavContrast(headerRef: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const header = headerRef.current;

    if (!header) {
      return;
    }

    // oxlint-disable-next-line typescript/consistent-return -- a React effect returns a cleanup only once it subscribes; the bare early `return` is React's "nothing to clean up"
    return watchContrast(header);
  }, [headerRef]);
}
