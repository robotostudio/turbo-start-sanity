import { readFileSync } from "node:fs";

import { FaqAccordion } from "@workspace/sanity-blocks/faq-accordion/index";
import { capture } from "@workspace/sanity-blocks/internal/testing/capture";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";

test("the FaqAccordion renders questions and optional link", () => {
  const html = renderToStaticMarkup(
    <FaqAccordion
      title="FAQs"
      link={{
        title: "All questions",
        href: "https://example.com",
      }}
      categories={[
        {
          _key: "cat-1",
          title: "General",
          faqs: [
            {
              _id: "faq-1",
              title: "How do I import schemas?",
            },
          ],
        },
      ]}
    />,
  );

  expect(html).toMatch(/FAQs/u);
  expect(html).toMatch(/How do I import schemas\?/u);
  expect(html).toMatch(/All questions/u);
});

test("the FaqAccordion renders subtitle and faq trigger titles", () => {
  const html = renderToStaticMarkup(
    <FaqAccordion
      subtitle="Helpful answers"
      categories={[
        {
          _key: "cat-1",
          title: "General",
          faqs: [
            {
              _id: "faq-2",
              title: "Where do the answers render?",
              richText: [
                {
                  _type: "block",
                  _key: "block-1",
                  children: [
                    { _type: "span", text: "Inside the shared package." },
                  ],
                },
              ],
            },
          ],
        },
      ]}
    />,
  );

  expect(html).toMatch(/Helpful answers/u);
  // Accordion trigger title is always rendered (even when closed)
  expect(html).toMatch(/Where do the answers render\?/u);
});

test("the FaqAccordion defaults to the first category", () => {
  const html = renderToStaticMarkup(
    <FaqAccordion
      title="FAQs"
      categories={[
        {
          _key: "cat-1",
          title: "First Category",
          faqs: [{ _id: "faq-1", title: "First question" }],
        },
        {
          _key: "cat-2",
          title: "Second Category",
          faqs: [{ _id: "faq-2", title: "Second question" }],
        },
      ]}
    />,
  );

  // Both category tabs are listed.
  expect(html).toMatch(/First Category/u);
  expect(html).toMatch(/Second Category/u);

  // Every category is also rendered into the inert measurement layer (it
  // reserves the tallest category's height), so assert the visible list only.
  const [visible] = html.split('inert=""');

  expect(visible).toMatch(/First question/u);
  expect(visible).not.toMatch(/Second question/u);
  // The first category tab is marked active, the second inactive.
  expect(html).toMatch(/aria-pressed="true".*aria-pressed="false"/su);
});

test("the FaqAccordion renders with no categories", () => {
  const html = renderToStaticMarkup(<FaqAccordion title="No items yet" />);

  expect(html).toMatch(/No items yet/u);
});

test("the FaqAccordion ends with an ask-your-own-question row", () => {
  const html = renderToStaticMarkup(
    <FaqAccordion
      categories={[
        {
          _key: "cat-1",
          title: "General",
          faqs: [{ _id: "faq-1", title: "How do I import schemas?" }],
        },
      ]}
    />,
  );

  expect(html).toMatch(/Can&#x27;t find it\? Type your own question here…/u);
  expect(html).not.toMatch(/aria-label="Ask"/u);
  expect(html).not.toMatch(/>\s*Clear\s*</u);
});

test("faqAccordion's ask input has a visible label tied to it", () => {
  const html = renderToStaticMarkup(<FaqAccordion title="FAQ" />);
  const input = capture(/<input[^>]*name="question"[^>]*>/u, html, 0);
  const inputId = capture(/ id="([^"]+)"/u, input);

  expect(inputId).not.toBe("");
  expect(html).toMatch(
    new RegExp(
      `<label[^>]*for="${inputId}"[^>]*>Ask your own question</label>`,
      "u",
    ),
  );
  expect(input).not.toContain("aria-label=");
});

test("faqAccordion renders answers on the server, outside the client module", () => {
  const read = (file: string) =>
    readFileSync(new URL(file, import.meta.url), "utf8");

  const html = renderToStaticMarkup(
    <FaqAccordion
      categories={[
        {
          _key: "cat-1",
          title: "General",
          faqs: [
            {
              _id: "faq-1",
              title: "Where do answers render?",
              richText: [
                {
                  _type: "block",
                  _key: "block-1",
                  children: [{ _type: "span", text: "On the server." }],
                },
              ],
            },
          ],
        },
      ]}
    />,
  );

  expect(html).toMatch(/On the server\./u);
  expect(read("./index.tsx")).not.toMatch(/^["']use client["']/u);
  expect(read("./faq-accordion-client.tsx")).not.toMatch(/rich-text/u);

  // A value import from the server module would pull RichText, PortableText
  // and CodeBlock into the client graph. Only `import type` is erased.
  // Strip the type-only imports, then no path to the server module may remain:
  // not a value import, a side-effect import or a re-export.
  const clientValueImports = read("./faq-accordion-client.tsx").replaceAll(
    /^import type [^;]*;/gmu,
    "",
  );

  expect(clientValueImports).not.toMatch(
    /["'](\.|\.\/index(\.tsx?)?|\.\.\/faq-accordion\/index|@workspace\/sanity-blocks\/faq-accordion\/index)["']/u,
  );
});

test.each([
  ["a data: url", "data:text/html,<script>alert(1)</script>"],
  ["the # fallback", "#"],
])("faqAccordion drops a contact link with %s", (_, href) => {
  const html = renderToStaticMarkup(
    <FaqAccordion
      title="FAQs"
      link={{ title: "Contact", description: "Talk to us", href }}
      categories={[]}
    />,
  );

  expect(html).not.toContain("Talk to us");
  expect(html).not.toContain("data:");
});

test("faqAccordion keeps a contact link with a relative href", () => {
  const html = renderToStaticMarkup(
    <FaqAccordion
      title="FAQs"
      link={{ title: "Contact", description: "Talk to us", href: "/contact" }}
      categories={[]}
    />,
  );

  expect(html).toMatch(/<a[^>]*href="\/contact"/u);
});
