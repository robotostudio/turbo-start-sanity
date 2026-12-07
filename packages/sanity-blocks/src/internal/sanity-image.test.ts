import { SanityImage } from "@workspace/sanity-blocks/internal/sanity-image";
import {
  resolveAssetId,
  svgUrlFromAssetId,
} from "@workspace/sanity-blocks/internal/sanity-image-asset";
import { capture } from "@workspace/sanity-blocks/internal/testing/capture";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";

test("resolveAssetId returns the id for a valid canonical asset id", () => {
  const id = "image-abc123def456-1200x630-png";

  expect(resolveAssetId({ id })).toBe(id);
});

test("resolveAssetId normalizes a stray drafts. prefix to canonical form", () => {
  expect(resolveAssetId({ id: "drafts.image-abc123-200x80-png" })).toBe(
    "image-abc123-200x80-png",
  );
});

test("resolveAssetId returns null for a missing image", () => {
  expect(resolveAssetId(null)).toBeNull();
  expect(resolveAssetId(undefined)).toBeNull();
});

test("resolveAssetId returns null for missing or undefined ids", () => {
  expect(resolveAssetId({})).toBeNull();
  expect(resolveAssetId({ id: undefined })).toBeNull();
  expect(resolveAssetId({ id: null })).toBeNull();
  expect(resolveAssetId({ id: "" })).toBeNull();
});

test("resolveAssetId returns null for malformed ids", () => {
  // Missing dimensions/format, wrong prefix, missing the `x` separator, and a
  // drafts-prefixed non-image ref all fail full-shape validation.
  expect(resolveAssetId({ id: "image-abc" })).toBeNull();
  expect(resolveAssetId({ id: "not-an-image" })).toBeNull();
  expect(resolveAssetId({ id: "image-abc123-200-png" })).toBeNull();
  expect(resolveAssetId({ id: "drafts.nope" })).toBeNull();
});

test("svgUrlFromAssetId derives the untransformed .svg URL for svg ids", () => {
  const url = svgUrlFromAssetId("image-abc123def456-210x32-svg");

  expect(url).not.toBeNull();
  // Strips the `image-` prefix and swaps the trailing `-svg` for `.svg`, with
  // no `?w=`/format transform that would rasterize the vector.
  expect(url).toMatch(/\/abc123def456-210x32\.svg$/u);
  expect(url).not.toContain("?");
});

test("svgUrlFromAssetId returns null for raster ids and null input", () => {
  expect(svgUrlFromAssetId("image-abc123-1200x630-png")).toBeNull();
  expect(svgUrlFromAssetId("image-abc123-1200x630-webp")).toBeNull();
  expect(svgUrlFromAssetId(null)).toBeNull();
});

test("no-JS fallback carries the authored crop/hotspot framing in its src", () => {
  const html = renderToStaticMarkup(
    createElement(SanityImage, {
      image: {
        id: "image-abc123def456-1000x1000-png",
        preview: "data:image/svg+xml;base64,AAAA",
        crop: { top: 0.1, bottom: 0.1, left: 0.2, right: 0.2 },
        hotspot: { x: 0.5, y: 0.5 },
      },
      width: 400,
    }),
  );

  // The lib hides the real <img> until JS reveals it, so a <noscript> plain
  // <img> is the no-JS fallback — and it must reuse the same crop, or a cropped
  // asset reframes with JS off. The crop becomes a Sanity `rect` transform.
  expect(html).toContain("<noscript>");

  const src = /<noscript>.*?src="([^"]+)"/su.exec(html)?.[1];

  expect(src).toContain("rect=");
});

test("no fallback <img> is emitted when the image has no preview", () => {
  const html = renderToStaticMarkup(
    createElement(SanityImage, {
      image: { id: "image-abc123def456-1000x1000-png" },
      width: 400,
    }),
  );

  expect(html).not.toContain("<noscript>");
});

const PREVIEW_IMAGE = {
  id: "image-abc123def456-1000x1000-png",
  preview: "data:image/svg+xml;base64,AAAA",
};

test.each([
  { name: "loading=eager", props: { loading: "eager" } },
  { name: "fetchPriority=high", props: { fetchPriority: "high" } },
] as const)(
  "a $name image is a visible <img> in the server HTML",
  ({ props }) => {
    const html = renderToStaticMarkup(
      createElement(SanityImage, {
        image: PREVIEW_IMAGE,
        width: 400,
        ...props,
      }),
    );

    // The lib's preview mode hides the real <img> (opacity:0, 10px) until a
    // React onLoad reveals it, so LCP waits on hydration. A priority image
    // renders one plain <img>: no LQIP placeholder, no hiding style, no
    // noscript.
    expect(html.match(/<img /gu)).toHaveLength(1);
    expect(html).toMatch(/<img [^>]*srcSet="[^"]+"/u);
    expect(html).not.toContain("data-lqip");
    expect(html).not.toContain("opacity:0");
    expect(html).not.toContain("<noscript>");
  },
);

test("a lazy image keeps its LQIP placeholder", () => {
  const html = renderToStaticMarkup(
    createElement(SanityImage, { image: PREVIEW_IMAGE, width: 400 }),
  );

  expect(html).toContain("data-lqip");
});

test("the no-JS fallback carries one src, not a second copy of the srcset", () => {
  const html = renderToStaticMarkup(
    createElement(SanityImage, {
      image: PREVIEW_IMAGE,
      sizes: "100vw",
      width: 400,
    }),
  );

  const noscript = capture(/<noscript>(.*?)<\/noscript>/su, html);

  expect(noscript).toMatch(/src="[^"]+"/u);
  expect(noscript).not.toContain("srcSet");
  expect(noscript).not.toContain("sizes");
});
