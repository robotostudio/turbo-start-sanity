import { expect, test } from "vitest";

import { startOf } from "./mux-video-start";

test("an autoplay clip waits for the play button under reduced motion", () => {
  expect(startOf(true, true)).toBe("press");
});

test("an autoplay clip plays on its own when motion is allowed", () => {
  expect(startOf(true, false)).toBe("autoplay");
});

test("an autoplay clip shows only its poster until the preference is known", () => {
  expect(startOf(true, undefined)).toBe("waiting");
});

test("a clip without autoplay always waits for a press", () => {
  expect(startOf(false, false)).toBe("press");
  expect(startOf(false, undefined)).toBe("press");
});
