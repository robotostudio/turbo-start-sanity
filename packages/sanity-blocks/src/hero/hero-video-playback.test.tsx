// @vitest-environment jsdom
import { act, Suspense } from "react";
import { createRoot, type Root } from "react-dom/client";

import type { HeroVideoData } from "./hero-video";

const VIDEO: HeroVideoData = {
  light: {
    mediaType: "sanity",
    mobileWebm: "https://cdn/m.webm",
    webm: "https://cdn/d.webm",
  },
};

let container: HTMLDivElement;
let root: Root;
const play = vi.fn<() => Promise<void>>();

beforeEach(() => {
  // The toggle's choice lives in module state, so each test gets a fresh copy.
  vi.resetModules();
  // Node 25+ defines its own `localStorage`, unset without a backing file,
  // which shadows jsdom's, so the test brings its own.
  const stored = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
  });
  Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);
  Object.defineProperty(window, "innerWidth", {
    configurable: true,
    value: 1400,
  });
  // No reduced-motion preference, so the clip plays until pressed.
  window.matchMedia = vi.fn((query: string) => ({
    addEventListener: vi.fn(),
    matches: false,
    media: query,
    removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia;
  play.mockReset().mockResolvedValue(undefined);
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(play);
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {
    // jsdom does not implement media playback
  });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(() => root.unmount());
  container.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

async function renderHero() {
  const { HeroVideo, HeroVideoToggle } = await import("./hero-video");
  await act(async () => {
    root.render(
      <Suspense fallback={null}>
        <HeroVideo video={VIDEO} />
        <HeroVideoToggle video={VIDEO} />
      </Suspense>
    );
  });
  const toggle = container.querySelector("button");
  if (!toggle) {
    throw new Error("no toggle rendered");
  }
  return toggle;
}

const press = (button: HTMLButtonElement) =>
  act(async () => {
    button.click();
  });

// The rung is read once per mount: a resize followed by a press must not swap
// the source, which would remount the element and refetch from frame 0.
test("pausing after a resize keeps the element and its source", async () => {
  const toggle = await renderHero();
  const element = container.querySelector("video");
  expect(element?.querySelector("source")?.getAttribute("src")).toBe(
    "https://cdn/d.webm"
  );

  Object.defineProperty(window, "innerWidth", {
    configurable: true,
    value: 800,
  });
  await press(toggle);
  await press(toggle);

  const after = container.querySelector("video");
  expect(after).toBe(element);
  expect(after?.querySelector("source")?.getAttribute("src")).toBe(
    "https://cdn/d.webm"
  );
});

// A refused play() (a power saver) leaves the poster up, so the toggle must
// read paused, making its first press "play".
test("a refused play shows the toggle as paused, without storing it", async () => {
  play.mockRejectedValue(new DOMException("refused", "NotAllowedError"));
  const toggle = await renderHero();

  expect(toggle.getAttribute("aria-pressed")).toBe("true");
  expect(localStorage.getItem("hero-video-motion")).toBeNull();

  play.mockResolvedValue(undefined);
  const callsBefore = play.mock.calls.length;
  await press(toggle);

  expect(toggle.getAttribute("aria-pressed")).toBe("false");
  expect(play.mock.calls.length).toBeGreaterThan(callsBefore);
});

test("an aborted play leaves the toggle playing", async () => {
  play.mockRejectedValue(new DOMException("aborted", "AbortError"));
  const toggle = await renderHero();

  expect(toggle.getAttribute("aria-pressed")).toBe("false");
});
