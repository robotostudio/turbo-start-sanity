import { readFileSync } from "node:fs";
import {
  LogoCloud,
  logoCloudRepeats,
} from "@workspace/sanity-blocks/logo-cloud/index";
import { renderToStaticMarkup } from "react-dom/server";

test("LogoCloud renders the logos", () => {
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
    />
  );

  expect(html).toMatch(/alt="Acme"/);
  expect(html).toMatch(/href="https:\/\/example\.com"/);
  expect(html).toContain('target="_blank"');
});

test("LogoCloud renders logos without a link", () => {
  const html = renderToStaticMarkup(
    <LogoCloud
      logos={[
        {
          _key: "logo-1",
          image: { id: "image-def456-200x80-png", alt: "Beta" },
        },
      ]}
    />
  );

  expect(html).toMatch(/alt="Beta"/);
  expect(html).not.toContain("<a ");
});

test("LogoCloud renders nothing when there are no logos", () => {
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

test("LogoCloud is a server component and renders two viewport-wide cycles", () => {
  const source = readFileSync(new URL("./index.tsx", import.meta.url), "utf8");
  const html = renderToStaticMarkup(
    <LogoCloud
      logos={DEMO_LOGO_IDS.map((id, index) => ({
        _key: `logo-${index}`,
        image: { id, alt: `Logo ${index}` },
      }))}
    />
  );

  expect(source).not.toMatch(/^["']use client["']/);
  // Each cycle repeats the 9 logos 3 times (about 1,320px each, so 3 span
  // 3,840px), and the loop needs two cycles: 54 images.
  expect(html.match(/<img /g)).toHaveLength(54);
});

test("LogoCloud repeats a wide list until a cycle spans 5120px", () => {
  // Four 400x40 logos: 240px wide at the 24px floor height, plus the 48px gap,
  // so 1,152px a list. Five lists span 5,120px, as many as main rendered, so a
  // 5120px-wide screen sees no gap.
  const html = renderToStaticMarkup(
    <LogoCloud
      logos={Array.from({ length: 4 }, (_, index) => ({
        _key: `logo-${index}`,
        image: { id: `image-w${index}-400x40-svg`, alt: `Logo ${index}` },
      }))}
    />
  );

  // Two cycles of five lists of four logos: 40 images, as on main.
  expect(html.match(/<img /g)).toHaveLength(40);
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

test("LogoCloud offers a pause toggle, and drops it with the motion under reduced motion", () => {
  const html = renderToStaticMarkup(
    <LogoCloud
      logos={[
        { _key: "logo-1", image: { id: "image-abc-200x80-png", alt: "A" } },
      ]}
    />
  );

  const toggle = html.match(/<button[^>]*>/)?.[0] ?? "";
  expect(toggle).toContain('aria-label="Pause scrolling logos"');
  expect(toggle).toContain('aria-pressed="false"');
  expect(toggle).toContain("motion-reduce:hidden");
  // Playing until pressed: the CSS pause hook is absent.
  expect(html).not.toMatch(/ data-paused=/);
  expect(html).toContain("data-paused:[animation-play-state:paused]");
});

test("LogoCloud wraps the first list and hides the loop copies under reduced motion", () => {
  const html = renderToStaticMarkup(
    <LogoCloud
      logos={[
        { _key: "logo-1", image: { id: "image-abc-200x80-png", alt: "A" } },
      ]}
    />
  );

  expect(html).toContain("motion-reduce:animate-none");
  // One visible list that wraps, every copy hidden with the motion.
  expect(html.match(/motion-reduce:flex-wrap/g)).toHaveLength(1);
  const copies = html.match(/<div aria-hidden="true"[^>]*>/g) ?? [];
  expect(copies.length).toBeGreaterThan(0);
  for (const copy of copies) {
    expect(copy).toContain("motion-reduce:hidden");
  }
});
