import { renderToStaticMarkup } from "react-dom/server";

import { isMotionPaused, MotionToggle } from "./motion-toggle";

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

test("MotionToggle keeps its name and reports the state with aria-pressed", () => {
  const playing = renderToStaticMarkup(
    <MotionToggle
      label="Pause background video"
      onToggle={noop}
      paused={false}
    />
  );
  const paused = renderToStaticMarkup(
    <MotionToggle label="Pause background video" onToggle={noop} paused />
  );

  expect(playing).toMatch(/<button[^>]*type="button"/);
  expect(playing).toContain('aria-label="Pause background video"');
  expect(playing).toContain('aria-pressed="false"');
  expect(playing).toContain('data-icon="pause"');

  expect(paused).toContain('aria-label="Pause background video"');
  expect(paused).toContain('aria-pressed="true"');
  expect(paused).toContain('data-icon="play"');
});
