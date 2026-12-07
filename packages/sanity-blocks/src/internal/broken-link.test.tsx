import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, test, vi } from "vitest";

import { RichText } from "./rich-text";
import { SanityButtons } from "./sanity-buttons";

// Draft mode encodes the Studio edit URL into strings as zero-width
// characters; published content never carries them.
const STEGA = "​‌​‌";

afterEach(() => {
  vi.restoreAllMocks();
});

function richTextWithLink(text: string, href: string) {
  return [
    {
      _type: "block",
      _key: "b1",
      markDefs: [{ _type: "customLink", _key: "m1", href }],
      children: [{ _type: "span", _key: "s1", text, marks: ["m1"] }],
    },
  ];
}

test("a button with an unsafe href shows its words, not 'Link Broken', to visitors", () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {
    // Silenced: the test reads the calls, not the console.
  });

  const html = renderToStaticMarkup(
    <SanityButtons
      buttons={[{ _key: "a", text: "Get started", href: "data:text/html,x" }]}
    />,
  );

  expect(html).not.toContain("Link Broken");
  expect(html).toContain("Get started");
  expect(html).not.toContain("<a");
  expect(warn).toHaveBeenCalledWith(
    expect.stringContaining("[SafeHref] WARN: Dropped"),
  );
});

test("a button with an unsafe href keeps the 'Link Broken' hint in a preview", () => {
  vi.spyOn(console, "warn").mockImplementation(() => {
    // Silenced: the test reads the calls, not the console.
  });

  const html = renderToStaticMarkup(
    <SanityButtons
      buttons={[{ _key: "a", text: `Get started${STEGA}`, href: "#" }]}
    />,
  );

  expect(html).toContain("Link Broken");
});

test("a button with a safe href still links", () => {
  const html = renderToStaticMarkup(
    <SanityButtons buttons={[{ _key: "a", text: "Docs", href: "/docs" }]} />,
  );

  expect(html).toMatch(/<a[^>]*href="\/docs"/u);
});

test("a text link with no target shows its words, not 'Link Broken', to visitors", () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {
    // Silenced: the test reads the calls, not the console.
  });

  const html = renderToStaticMarkup(
    <RichText richText={richTextWithLink("read more", "#")} />,
  );

  expect(html).not.toContain("Link Broken");
  expect(html).toContain("read more");
  expect(html).not.toContain("<a");
  expect(warn).toHaveBeenCalledWith(
    expect.stringContaining("[SafeHref] WARN: Dropped"),
  );
});

test("a text link with no target keeps the 'Link Broken' hint in a preview", () => {
  vi.spyOn(console, "warn").mockImplementation(() => {
    // Silenced: the test reads the calls, not the console.
  });

  const html = renderToStaticMarkup(
    <RichText richText={richTextWithLink(`read more${STEGA}`, "#")} />,
  );

  expect(html).toContain("Link Broken");
});

test("a safe text link still links", () => {
  const html = renderToStaticMarkup(
    <RichText
      richText={richTextWithLink("read more", "https://example.com")}
    />,
  );

  expect(html).toMatch(/<a[^>]*href="https:\/\/example.com"/u);
});
