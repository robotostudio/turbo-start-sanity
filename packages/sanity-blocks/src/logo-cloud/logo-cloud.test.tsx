import { readFileSync } from "node:fs";

import { LogoCloud } from "@workspace/sanity-blocks/logo-cloud/index";
import { logoCloudRepeats } from "@workspace/sanity-blocks/logo-cloud/logo-cloud-repeats";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";

test("the LogoCloud renders the logos", () => {
  const html = renderToStaticMarkup(
    <LogoCloud
      logos={[
        {
          _key: "logo-1",
          image: { id: "image-abc123-200x80-png", alt: "Acme" },
          href: "https://example.com",
          openInNewTab: true,
        },
      ]}
    />,
  );

  expect(html).toMatch(/alt="Acme"/u);
  expect(html).toMatch(/href="https:\/\/example\.com"/u);
  expect(html).toContain('target="_blank"');
});

test("the LogoCloud renders logos without a link", () => {
  const html = renderToStaticMarkup(
    <LogoCloud
      logos={[
        {
          _key: "logo-1",
          image: { id: "image-def456-200x80-png", alt: "Beta" },
        },
      ]}
    />,
  );

  expect(html).toMatch(/alt="Beta"/u);
  expect(html).not.toContain("<a ");
});

test("the LogoCloud renders nothing when there are no logos", () => {
  const html = renderToStaticMarkup(<LogoCloud />);

  expect(html).toBe("");
});

// The nine logos the demo dataset's Logo Cloud carries, ids as stored.
const DEMO_LOGO_IDS = [
  "image-a-98x28-svg",
  "image-b-104x22-svg",
  "image-c-84x27-svg",
  "image-d-113x24-svg",
  "image-e-86x24-svg",
  "image-f-102x24-svg",
  "image-g-100x24-svg",
  "image-h-92x28-svg",
  "image-i-141x25-svg",
];

test("logoCloud is a server component and renders two viewport-wide cycles", () => {
  const source = readFileSync(new URL("index.tsx", import.meta.url), "utf8");

  const html = renderToStaticMarkup(
    <LogoCloud
      logos={DEMO_LOGO_IDS.map((id, index) => ({
        _key: `logo-${index}`,
        image: { id, alt: `Logo ${index}` },
      }))}
    />,
  );

  expect(source).not.toMatch(/^["']use client["']/u);
  // Each cycle repeats the 9 logos 3 times (about 1,320px each, so 3 span
  // 3,840px), and the loop needs two cycles: 54 images.
  expect(html.match(/<img /gu)).toHaveLength(54);
});

test("logoCloud repeats a wide list until a cycle spans 5120px", () => {
  // Four 400x40 logos: 240px wide at the 24px floor height, plus the 48px gap,
  // so 1,152px a list. Five lists span 5,120px, as many as main rendered, so a
  // 5120px-wide screen sees no gap.
  const html = renderToStaticMarkup(
    <LogoCloud
      logos={Array.from({ length: 4 }, (_, index) => ({
        _key: `logo-${index}`,
        image: { id: `image-w${index}-400x40-svg`, alt: `Logo ${index}` },
      }))}
    />,
  );

  // Two cycles of five lists of four logos: 40 images, as on main.
  expect(html.match(/<img /gu)).toHaveLength(40);
});

test("logoCloudRepeats measures a raster logo by its cropped width", () => {
  // A 2000x40 png renders 24px high. Uncropped it is 1,200px wide; cropped to
  // its middle 40% it is 480px, plus the 48px gap: 528px, so ten repeats.
  const logo = {
    _key: "wide",
    image: {
      id: "image-wide-2000x40-png",
      crop: { top: 0, bottom: 0, left: 0.3, right: 0.3 },
    },
  };

  expect(logoCloudRepeats([logo])).toBe(10);
});
