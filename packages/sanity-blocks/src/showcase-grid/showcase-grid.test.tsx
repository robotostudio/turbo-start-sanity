import type { ShowcaseGridItem } from "@workspace/sanity-blocks/showcase-grid/index";
import { ShowcaseGrid } from "@workspace/sanity-blocks/showcase-grid/index";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";

function item(
  key: string,
  overrides: Partial<ShowcaseGridItem> = {},
): ShowcaseGridItem {
  return {
    _key: key,
    siteName: `Site ${key}`,
    screenshot: { id: `image-${key}abc123-1200x800-png`, alt: `Site ${key}` },
    ...overrides,
  };
}

/** Each screenshot in page order, as a full-width banner or a grid card
 * (cards are `<article>`s). */
function layout(html: string) {
  const order: string[] = [];
  let inCard = false;

  for (const [token, name] of html.matchAll(
    /<article|alt="(.+?) website screenshot"/gu,
  )) {
    if (token === "<article") {
      inCard = true;
    } else {
      order.push(`${inCard ? "card" : "banner"} ${name}`);
      inCard = false;
    }
  }

  return order;
}

test("the ShowcaseGrid promotes the first item to the banner when nothing is flagged featured", () => {
  const html = renderToStaticMarkup(
    <ShowcaseGrid items={[item("a"), item("b"), item("c")]} title="Showcase" />,
  );

  expect(layout(html)).toStrictEqual([
    "banner Site a",
    "card Site b",
    "card Site c",
  ]);
});

test("the ShowcaseGrid leads with the flagged item and moves later flagged items below the cards", () => {
  const html = renderToStaticMarkup(
    <ShowcaseGrid
      items={[
        item("a"),
        item("b", { featured: true }),
        item("c"),
        item("d", { featured: true }),
      ]}
      title="Showcase"
    />,
  );

  expect(layout(html)).toStrictEqual([
    "banner Site b",
    "card Site a",
    "card Site c",
    "banner Site d",
  ]);
});

test("the ShowcaseGrid links a card out when it has a url", () => {
  const html = renderToStaticMarkup(
    <ShowcaseGrid
      items={[item("a", { url: "https://example.com" })]}
      title="Showcase"
    />,
  );

  expect(html).toContain('href="https://example.com"');
  expect(html).toContain('rel="noopener noreferrer"');
});

test("the ShowcaseGrid drops a javascript: url rather than rendering it", () => {
  const html = renderToStaticMarkup(
    <ShowcaseGrid
      // oxlint-disable-next-line eslint/no-script-url -- test input: the block must drop a javascript: URL
      items={[item("a", { url: "javascript:alert(1)" })]}
      title="Showcase"
    />,
  );

  // oxlint-disable-next-line eslint/no-script-url -- asserts the javascript: scheme never reaches the markup
  expect(html).not.toContain("javascript:");
});

test("the ShowcaseGrid renders a heading-only section when there are no items", () => {
  const html = renderToStaticMarkup(
    <ShowcaseGrid items={[]} title="Showcase" />,
  );

  expect(html).toContain("Showcase");
});
