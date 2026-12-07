import { afterEach, expect, test, vi } from "vitest";

import { scrollBehavior } from "./use-active-heading";

function stubReducedMotion(reduce: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: reduce && query === "(prefers-reduced-motion: reduce)",
  }));
}

afterEach(() => {
  vi.unstubAllGlobals();
});

test("a click in the TOC jumps instead of gliding under reduced motion", () => {
  stubReducedMotion(true);

  expect(scrollBehavior()).toBe("instant");
});

test("a click in the TOC glides when motion is allowed", () => {
  stubReducedMotion(false);

  expect(scrollBehavior()).toBe("smooth");
});
