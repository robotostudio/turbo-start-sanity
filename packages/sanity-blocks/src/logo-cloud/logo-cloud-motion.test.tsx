// @vitest-environment jsdom
import { LogoCloud } from "@workspace/sanity-blocks/logo-cloud/index";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, test } from "vitest";

/** A list a visitor can reach: neither inert nor hidden from assistive tech. */
function isExposed(list: Element) {
  return (
    !list.hasAttribute("inert") && list.getAttribute("aria-hidden") !== "true"
  );
}

function hrefsIn(root: ParentNode | undefined) {
  return [...(root?.querySelectorAll("a") || [])].map((link) =>
    link.getAttribute("href"),
  );
}

const LINKED_LOGOS = ["a", "b", "c"].map((name) => ({
  _key: `logo-${name}`,
  href: `https://example.com/${name}`,
  image: { id: `image-${name}-200x80-png`, alt: name },
}));

function renderLogoCloud() {
  Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  act(() => {
    root.render(<LogoCloud logos={LINKED_LOGOS} />);
  });
  const toggle = container.querySelector("button");
  const track = container.querySelector<HTMLElement>("section > div > div");

  if (!(toggle && track)) {
    throw new Error("no marquee rendered");
  }

  return {
    cleanup: () => {
      act(() => {
        root.unmount();
      });
      container.remove();
    },
    container,
    toggle,
    track,
  };
}

test("logoCloud exposes its links once: one list, every loop copy inert and hidden", () => {
  const { cleanup, container, track } = renderLogoCloud();

  const exposed = [...track.children].filter(isExposed);
  const [first] = exposed;

  expect(exposed).toHaveLength(1);
  expect(hrefsIn(first)).toStrictEqual(LINKED_LOGOS.map((logo) => logo.href));

  // Any other copy of a link sits inside an inert, hidden list.
  const reachable = [...container.querySelectorAll("a")].filter(
    (link) => !link.closest("[inert]"),
  );

  expect(reachable).toHaveLength(LINKED_LOGOS.length);

  cleanup();
});

test("logoCloud's toggle pauses the track and reports it with aria-pressed", () => {
  const { cleanup, toggle, track } = renderLogoCloud();

  expect(toggle.getAttribute("aria-label")).toBe("Pause scrolling logos");
  expect(toggle.getAttribute("aria-pressed")).toBe("false");
  expect(Object.hasOwn(track.dataset, "paused")).toBe(false);

  act(() => {
    toggle.click();
  });

  expect(toggle.getAttribute("aria-pressed")).toBe("true");
  expect(Object.hasOwn(track.dataset, "paused")).toBe(true);

  cleanup();
});

test("logoCloud's toggle plays the track again on a second press", () => {
  const { cleanup, toggle, track } = renderLogoCloud();

  act(() => {
    toggle.click();
  });
  act(() => {
    toggle.click();
  });

  expect(toggle.getAttribute("aria-pressed")).toBe("false");
  expect(Object.hasOwn(track.dataset, "paused")).toBe(false);

  cleanup();
});
