import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { Navbar } from "@/components/navbar";

// oxlint-disable-next-line roboto/no-module-mocking, vitest/prefer-import-in-mock -- the image and URL helpers read @workspace/env/client directly; a partial env fails the typed form
vi.mock("@workspace/env/client", () => ({ env: {} }));

// The compositor re-filters every backdrop-filter element under the sticky bar
// on each scroll frame, so the bar keeps exactly one (ROB-4664). Matches inline
// styles, arbitrary classes and Tailwind backdrop-* utilities.
const BACKDROP_LAYER =
  /<[^>]*((?<!-webkit-)backdrop-filter|backdrop-(blur|saturate|brightness|contrast|grayscale|hue-rotate|invert|opacity|sepia))[^>]*>/gu;

describe("navbar backdrop", () => {
  it("renders a single backdrop-filter layer", () => {
    const html = renderToStaticMarkup(
      <Navbar navbarData={null} settingsData={null} />,
    );

    const layers = html.match(BACKDROP_LAYER);

    expect(layers).toHaveLength(1);
  });
});
