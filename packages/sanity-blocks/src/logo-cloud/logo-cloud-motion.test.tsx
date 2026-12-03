// @vitest-environment jsdom
import { LogoCloud } from "@workspace/sanity-blocks/logo-cloud/index";
import { act } from "react";
import { createRoot } from "react-dom/client";

const LINKED_LOGOS = ["a", "b", "c"].map((name) => ({
  _key: `logo-${name}`,
  href: `https://example.com/${name}`,
  image: { id: `image-${name}-200x80-png`, alt: name },
}));

async function renderLogoCloud() {
  Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  await act(async () => {
    root.render(<LogoCloud logos={LINKED_LOGOS} />);
  });
  const toggle = container.querySelector("button");
  const track = container.querySelector("section > div > div");
  if (!(toggle && track)) {
    throw new Error("no marquee rendered");
  }
  return {
    cleanup: async () => {
      await act(() => root.unmount());
      container.remove();
    },
    container,
    toggle,
    track,
  };
}

test("LogoCloud exposes its links once: one list, every loop copy inert and hidden", async () => {
  const { cleanup, container, track } = await renderLogoCloud();

  const exposed = [...track.children].filter(
    (list) =>
      !list.hasAttribute("inert") && list.getAttribute("aria-hidden") !== "true"
  );
  expect(exposed).toHaveLength(1);
  const hrefs = (root: ParentNode) =>
    [...root.querySelectorAll("a")].map((link) => link.getAttribute("href"));
  expect(hrefs(exposed[0] as Element)).toEqual(
    LINKED_LOGOS.map((logo) => logo.href)
  );
  // Any other copy of a link sits inside an inert, hidden list.
  const reachable = [...container.querySelectorAll("a")].filter(
    (link) => !link.closest("[inert]")
  );
  expect(reachable).toHaveLength(LINKED_LOGOS.length);

  await cleanup();
});

test("LogoCloud's toggle pauses the track and reports it with aria-pressed", async () => {
  const { cleanup, toggle, track } = await renderLogoCloud();

  expect(toggle.getAttribute("aria-label")).toBe("Pause scrolling logos");
  expect(toggle.getAttribute("aria-pressed")).toBe("false");
  expect(track.hasAttribute("data-paused")).toBe(false);

  await act(async () => toggle.click());
  expect(toggle.getAttribute("aria-pressed")).toBe("true");
  expect(track.hasAttribute("data-paused")).toBe(true);

  await act(async () => toggle.click());
  expect(toggle.getAttribute("aria-pressed")).toBe("false");
  expect(track.hasAttribute("data-paused")).toBe(false);

  await cleanup();
});
