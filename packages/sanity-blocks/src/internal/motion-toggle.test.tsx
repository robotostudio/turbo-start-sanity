import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";

import { isMotionPaused } from "./motion-paused";
import { MotionToggle } from "./motion-toggle";

test("isMotionPaused starts paused under reduced motion and plays otherwise", () => {
  expect(isMotionPaused(null, true)).toBe(true);
  expect(isMotionPaused(null, false)).toBe(false);
});

test("isMotionPaused waits while the motion preference is still unknown", () => {
  expect(isMotionPaused(null, undefined)).toBe(true);
});

test("isMotionPaused lets a press override the motion preference", () => {
  expect(isMotionPaused("playing", true)).toBe(false);
  expect(isMotionPaused("paused", false)).toBe(true);
  expect(isMotionPaused("playing", undefined)).toBe(false);
});

const noop = () => {
  // a static render never clicks
};

test("motionToggle shows the pause icon while motion plays", () => {
  const playing = renderToStaticMarkup(
    <MotionToggle
      label="Pause background video"
      onToggle={noop}
      paused={false}
    />,
  );

  expect(playing).toMatch(/<button[^>]*type="button"/u);
  expect(playing).toContain('aria-label="Pause background video"');
  expect(playing).toContain('aria-pressed="false"');
  expect(playing).toContain('data-icon="pause"');
});

test("motionToggle keeps its name and reports a pause with aria-pressed", () => {
  const paused = renderToStaticMarkup(
    <MotionToggle label="Pause background video" onToggle={noop} paused />,
  );

  expect(paused).toContain('aria-label="Pause background video"');
  expect(paused).toContain('aria-pressed="true"');
  expect(paused).toContain('data-icon="play"');
});
