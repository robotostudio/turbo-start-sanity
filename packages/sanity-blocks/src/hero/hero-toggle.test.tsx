import { HeroBlock } from "@workspace/sanity-blocks/hero/index";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";

import { READY_MUX } from "../internal/testing/fixtures";
import { playsOn } from "./hero-video-sources";
import { hasVideoSource } from "./media-type";

const PHONE_ONLY = { mediaType: "sanity", mobileWebm: "https://cdn/m.webm" };

// The toggle shows only where a clip renders: a set holding only the phone
// encode renders nothing on the desktop rung, so it must not offer a toggle.
test("playsOn matches what the file background renders at each rung", () => {
  expect(playsOn(PHONE_ONLY, "1080p")).toBe(false);
  expect(playsOn(PHONE_ONLY, "720p")).toBe(true);
  expect(playsOn({ webm: "https://cdn/d.webm" }, "480p")).toBe(true);
  expect(playsOn({ hevc: "https://cdn/d.mp4" }, "1080p")).toBe(true);
  expect(playsOn(null, "1080p")).toBe(false);
});

test("playsOn follows the Mux path when one is selected", () => {
  expect(playsOn({ mediaType: "mux", mux: READY_MUX }, "1080p")).toBe(true);
  expect(
    playsOn({ mediaType: "mux", webm: "https://cdn/d.webm" }, "1080p"),
  ).toBe(false);
});

test("hasVideoSource is true for any clip on some screen, and false without one", () => {
  expect(hasVideoSource(PHONE_ONLY)).toBe(true);
  expect(hasVideoSource({ mediaType: "mux", mux: READY_MUX })).toBe(true);
  expect(hasVideoSource({})).toBe(false);
  expect(hasVideoSource(null)).toBe(false);
});

// The 144px floor makes room for the toggle below the navbar; a hero with no
// video keeps the layout it had before the toggle.
test("heroBlock keeps a banner floor only when there is a video to pause", () => {
  const withVideo = renderToStaticMarkup(
    <HeroBlock
      isFirst
      title="T"
      video={{ light: { webm: "https://cdn/d.webm" } }}
    />,
  );

  const without = renderToStaticMarkup(<HeroBlock isFirst title="T" />);

  const later = renderToStaticMarkup(
    <HeroBlock title="T" video={{ light: { webm: "https://cdn/d.webm" } }} />,
  );

  expect(withVideo).toContain("min-h-36");
  expect(without).not.toContain("min-h-36");
  expect(later).toContain("min-h-36");
});
