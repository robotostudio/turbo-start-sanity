import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";

import { headingTextToSlug } from "./heading-slug";
import { RichText } from "./rich-text";
import { getTableOfContents } from "./table-of-contents";

const heading = (_key: string, text: string, style = "h2") => ({
  _type: "block",
  _key,
  style,
  markDefs: [],
  children: [{ _type: "span" as const, text }],
});

type Heading = ReturnType<typeof heading>;

function renderedIds(blocks: Heading[]): string[] {
  const html = renderToStaticMarkup(<RichText richText={blocks} />);

  return [...html.matchAll(/<h\d[^>]* id="([^"]*)"/gu)].map(
    (match) => match[1] || "",
  );
}

function tocSlugs(blocks: Heading[]): string[] {
  const slugs: string[] = [];

  const walk = (items: ReturnType<typeof getTableOfContents>) => {
    for (const item of items) {
      slugs.push(item.slug);
      walk(item.children);
    }
  };

  walk(getTableOfContents(blocks));

  return slugs;
}

test("keeps ASCII slugs as they were", () => {
  expect(headingTextToSlug("Hello, World!")).toBe("hello-world");
  expect(headingTextToSlug("  Use Sanity Live  ")).toBe("use-sanity-live");
  expect(headingTextToSlug("a_b  c-d")).toBe("ab-c-d");
  expect(headingTextToSlug("Café crème")).toBe("cafe-creme");
  expect(headingTextToSlug("☀️ Summer 1️⃣")).toBe("summer-1");
});

test("gives Cyrillic, CJK and Arabic headings a non-empty slug", () => {
  expect(headingTextToSlug("Привет мир")).toBe("privet-mir");
  expect(headingTextToSlug("你好 世界")).toBe("你好-世界");
  expect(headingTextToSlug("مرحبا بالعالم")).toBe("mrhba-balaalm");
  expect(headingTextToSlug("नमस्ते दुनिया")).toBe("नमस्ते-दुनिया");
});

test("turns any space character into a dash, and still drops line breaks and tabs", () => {
  // U+3000 is the full-width space Chinese and Japanese text uses.
  expect(headingTextToSlug("你好\u3000世界")).toBe("你好-世界");
  // U+00A0 is the no-break space common in pasted copy.
  expect(headingTextToSlug("a\u00A0b")).toBe("a-b");
  // A soft line break or tab is still dropped, as before, so anchors hold.
  expect(headingTextToSlug("Hello\nWorld")).toBe("helloworld");
  expect(headingTextToSlug("a\tb")).toBe("ab");
});

test("falls back to a slug when the text has no letters or digits", () => {
  const blocks = [heading("a", "🚀"), heading("b", "❤️")];

  expect(renderedIds(blocks)).toStrictEqual(["heading", "heading-1"]);
  expect(tocSlugs(blocks)).toStrictEqual(["heading", "heading-1"]);
});

test("gives identical headings unique ids that the TOC links to", () => {
  const blocks = [
    heading("a", "Setup"),
    heading("b", "Setup", "h3"),
    heading("c", "Setup-1"),
    heading("d", "Setup"),
    heading("e", "你好"),
    heading("f", "你好"),
  ];

  const ids = ["setup", "setup-2", "setup-1", "setup-3", "你好", "你好-1"];

  expect(renderedIds(blocks)).toStrictEqual(ids);
  expect(tocSlugs(blocks)).toStrictEqual(ids);
});

test("counts headings the TOC skips so both paths dedupe alike", () => {
  const blocks = [
    heading("a", "Intro", "h1"),
    heading("b", "   "),
    heading("c", "Intro"),
    heading("d", "Heading"),
  ];

  expect(renderedIds(blocks)).toStrictEqual([
    "intro",
    "heading-1",
    "intro-1",
    "heading",
  ]);
  expect(tocSlugs(blocks)).toStrictEqual(["intro-1", "heading"]);
});
