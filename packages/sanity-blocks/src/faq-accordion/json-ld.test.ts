import { expect, test } from "vitest";

import { faqAccordionToJsonLd } from "./json-ld";

const block = (
  _type: string,
  children: { _type: string; text?: string }[],
) => ({ _type, children });

const span = (text: string) => ({ _type: "span", text });

interface FaqLike {
  title?: string | null;
  richText?: ReturnType<typeof block>[] | null;
}

const category = (faqs: FaqLike[]) => [
  { _key: "cat-1", title: "General", faqs },
];

const question = (name: string, text: string) => ({
  "@type": "Question",
  name,
  acceptedAnswer: { "@type": "Answer", text },
});

test("returns null for empty or missing faqs", () => {
  expect(faqAccordionToJsonLd({ categories: [] })).toBeNull();
  expect(faqAccordionToJsonLd({})).toBeNull();
  expect(faqAccordionToJsonLd({ categories: null })).toBeNull();
  expect(faqAccordionToJsonLd({ categories: category([]) })).toBeNull();
});

test("returns null when no faq has both title and richText", () => {
  expect(
    faqAccordionToJsonLd({
      categories: category([
        { title: "Q?", richText: null },
        { richText: [block("block", [span("no title")])] },
      ]),
    }),
  ).toBeNull();
});

test("builds FAQPage with mainEntity for a valid faq", () => {
  const result = faqAccordionToJsonLd({
    categories: category([
      {
        title: "What is JSON-LD?",
        richText: [block("block", [span("A serialization format.")])],
      },
    ]),
  });

  expect(result).toStrictEqual({
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [question("What is JSON-LD?", "A serialization format.")],
  });
});

test("filters out faqs missing title or richText, keeps valid ones", () => {
  const result = faqAccordionToJsonLd({
    categories: category([
      {
        title: "Valid?",
        richText: [block("block", [span("Yes.")])],
      },
      { title: null, richText: [block("block", [span("no title")])] },
      { title: "No body?", richText: null },
    ]),
  });

  expect(result?.mainEntity).toStrictEqual([question("Valid?", "Yes.")]);
});

test("aggregates valid faqs across multiple categories", () => {
  const result = faqAccordionToJsonLd({
    categories: [
      { faqs: [{ title: "Q1", richText: [block("block", [span("A1")])] }] },
      { faqs: [{ title: "Q2", richText: [block("block", [span("A2")])] }] },
    ],
  });

  expect(result?.mainEntity).toStrictEqual([
    question("Q1", "A1"),
    question("Q2", "A2"),
  ]);
});

test("joins multiple spans across multiple blocks", () => {
  const result = faqAccordionToJsonLd({
    categories: category([
      {
        title: "Multi-block?",
        richText: [
          block("block", [span("First. "), span("Second.")]),
          block("block", [span("Third.")]),
        ],
      },
    ]),
  });

  expect(result?.mainEntity).toStrictEqual([
    question("Multi-block?", "First. Second. Third."),
  ]);
});

test("ignores non-block rich text nodes", () => {
  const result = faqAccordionToJsonLd({
    categories: category([
      {
        title: "Image block?",
        richText: [
          { _type: "image", children: [span("should be ignored")] },
          block("block", [span("Only text.")]),
        ],
      },
    ]),
  });

  expect(result?.mainEntity).toStrictEqual([
    question("Image block?", "Only text."),
  ]);
});
