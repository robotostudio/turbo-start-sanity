import { FaqAccordion } from "@workspace/sanity-blocks/faq-accordion/index";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";

test("faqAccordion renders questions and optional link", () => {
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

test("faqAccordion renders subtitle and faq trigger titles", () => {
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

test("faqAccordion defaults to the first category", () => {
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
  const visible = html.split('inert=""')[0];

  expect(visible).toMatch(/First question/u);
  expect(visible).not.toMatch(/Second question/u);
  // The first category tab is marked active, the second inactive.
  expect(html).toMatch(/aria-pressed="true"/u);
  expect(html).toMatch(/aria-pressed="false"/u);
});

test("faqAccordion renders with no categories", () => {
  const html = renderToStaticMarkup(<FaqAccordion title="No items yet" />);

  expect(html).toMatch(/No items yet/u);
});

test("faqAccordion ends with an ask-your-own-question row", () => {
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
