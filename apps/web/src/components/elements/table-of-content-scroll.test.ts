import { afterEach, expect, test, vi } from "vitest";

import { scrollBehavior } from "./table-of-content";

function stubReducedMotion(reduce: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: reduce && query === "(prefers-reduced-motion: reduce)",
  }));
}

afterEach(() => {
  vi.unstubAllGlobals();
});

test("TOC clicks jump instead of gliding under reduced motion", () => {
  stubReducedMotion(true);
  expect(scrollBehavior()).toBe("instant");
});

test("TOC clicks glide when motion is allowed", () => {
  stubReducedMotion(false);
  expect(scrollBehavior()).toBe("smooth");
});
