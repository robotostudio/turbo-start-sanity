import { readFileSync } from "node:fs";
import { FaqAccordion } from "@workspace/sanity-blocks/faq-accordion/index";
import { renderToStaticMarkup } from "react-dom/server";

test("FaqAccordion renders questions and optional link", () => {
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
    />
  );

  expect(html).toMatch(/FAQs/);
  expect(html).toMatch(/How do I import schemas\?/);
  expect(html).toMatch(/All questions/);
});

test("FaqAccordion renders subtitle and faq trigger titles", () => {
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
    />
  );

  expect(html).toMatch(/Helpful answers/);
  // Accordion trigger title is always rendered (even when closed)
  expect(html).toMatch(/Where do the answers render\?/);
});

test("FaqAccordion defaults to the first category", () => {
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
    />
  );

  // Both category tabs are listed.
  expect(html).toMatch(/First Category/);
  expect(html).toMatch(/Second Category/);
  // Every category is also rendered into the inert measurement layer (it
  // reserves the tallest category's height), so assert the visible list only.
  const visible = html.split('inert=""')[0];
  expect(visible).toMatch(/First question/);
  expect(visible).not.toMatch(/Second question/);
  // The first category tab is marked active, the second inactive.
  expect(html).toMatch(/aria-pressed="true"/);
  expect(html).toMatch(/aria-pressed="false"/);
});

test("FaqAccordion renders with no categories", () => {
  const html = renderToStaticMarkup(<FaqAccordion title="No items yet" />);

  expect(html).toMatch(/No items yet/);
});

test("FaqAccordion ends with an ask-your-own-question row", () => {
  const html = renderToStaticMarkup(
    <FaqAccordion
      categories={[
        {
          _key: "cat-1",
          title: "General",
          faqs: [{ _id: "faq-1", title: "How do I import schemas?" }],
        },
      ]}
    />
  );

  expect(html).toMatch(/Can&#x27;t find it\? Type your own question here…/);
  expect(html).not.toMatch(/aria-label="Ask"/);
  expect(html).not.toMatch(/>\s*Clear\s*</);
});

test("FaqAccordion's ask input has a visible label tied to it", () => {
  const html = renderToStaticMarkup(<FaqAccordion title="FAQ" />);
  const input = html.match(/<input[^>]*name="question"[^>]*>/)?.[0] ?? "";
  const inputId = input.match(/ id="([^"]+)"/)?.[1];

  expect(inputId).toBeTruthy();
  expect(html).toMatch(
    new RegExp(`<label[^>]*for="${inputId}"[^>]*>Ask your own question</label>`)
  );
  expect(input).not.toContain("aria-label=");
});

test("FaqAccordion renders answers on the server, outside the client module", () => {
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
    />
  );

  expect(html).toMatch(/On the server\./);
  expect(read("./index.tsx")).not.toMatch(/^["']use client["']/);
  expect(read("./faq-accordion-client.tsx")).not.toMatch(/rich-text/);
  // A value import from the server module would pull RichText, PortableText
  // and CodeBlock into the client graph. Only `import type` is erased.
  // Strip the type-only imports, then no path to the server module may remain:
  // not a value import, a side-effect import or a re-export.
  const clientValueImports = read("./faq-accordion-client.tsx").replace(
    /^import type [^;]*;/gm,
    ""
  );
  expect(clientValueImports).not.toMatch(
    /["'](\.|\.\/index(\.tsx?)?|\.\.\/faq-accordion\/index|@workspace\/sanity-blocks\/faq-accordion\/index)["']/
  );
});

test.each([
  ["a data: url", "data:text/html,<script>alert(1)</script>"],
  ["the # fallback", "#"],
])("FaqAccordion drops a contact link with %s", (_, href) => {
  const html = renderToStaticMarkup(
    <FaqAccordion
      title="FAQs"
      link={{ title: "Contact", description: "Talk to us", href }}
      categories={[]}
    />
  );

  expect(html).not.toContain("Talk to us");
  expect(html).not.toContain("data:");
});

test("FaqAccordion keeps a contact link with a relative href", () => {
  const html = renderToStaticMarkup(
    <FaqAccordion
      title="FAQs"
      link={{ title: "Contact", description: "Talk to us", href: "/contact" }}
      categories={[]}
    />
  );

  expect(html).toMatch(/<a[^>]*href="\/contact"/);
});
