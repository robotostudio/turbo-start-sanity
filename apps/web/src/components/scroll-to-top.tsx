"use client";

import { usePathname, useSearchParams } from "next/navigation";
import type { JSX } from "react";
import { Suspense, useEffect, useRef } from "react";

// Some link components (e.g. base-ui NavigationMenuLink) bypass the App
// Router's scroll-to-top. Reset scroll on forward navigation, but let the
// browser restore position on back/forward (popstate).
function ScrollToTopInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const isPopNavigation = useRef(false);
  const hasMounted = useRef(false);

  // Key on pathname + query so a query-only popstate still re-runs the effect
  // to clear the flag; a pathname-only key would strand the next navigation.
  const routeKey = `${pathname}?${searchParams.toString()}`;
  const lastRouteKey = useRef(routeKey);
  const lastPathname = useRef(pathname);

  useEffect(() => {
    const markPop = () => {
      const popped = `${globalThis.location.pathname}?${globalThis.location.search.slice(1)}`;

      if (popped === lastRouteKey.current) {
        return;
      }

      isPopNavigation.current = true;
    };

    globalThis.addEventListener("popstate", markPop);

    return () => globalThis.removeEventListener("popstate", markPop);
  }, []);

  useEffect(() => {
    lastRouteKey.current = routeKey;
    const pathnameChanged = lastPathname.current !== pathname;
    lastPathname.current = pathname;

    if (!hasMounted.current) {
      hasMounted.current = true;

      return;
    }

    // Back/forward: let the browser restore the saved scroll position.
    if (isPopNavigation.current) {
      isPopNavigation.current = false;

      return;
    }

    // Forward navigation: skip in-page hash jumps and query-only changes (the
    // router handles those, and `scroll: false` keeps the page put), otherwise
    // reset to top.
    if (globalThis.location.hash || !pathnameChanged) {
      return;
    }

    // Explicit "instant": hero pages set `scroll-behavior: smooth`, which the
    // two-argument form would inherit and animate.
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [routeKey, pathname]);

  return null;
}

export function ScrollToTop(): JSX.Element {
  // `useSearchParams` reads request-time data, so it needs a Suspense boundary.
  return (
    <Suspense fallback={null}>
      <ScrollToTopInner />
    </Suspense>
  );
}
