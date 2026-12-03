import { readFileSync } from "node:fs";
import { LogoCloud } from "@workspace/sanity-blocks/logo-cloud/index";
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
  // Each cycle repeats the 9 logos twice (about 1,330px, so two spans
  // 2,560px), and the loop needs two cycles: 36 images. It rendered 54.
  expect(html.match(/<img /g)).toHaveLength(36);
});
