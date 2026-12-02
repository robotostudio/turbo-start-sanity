import type { Answer, FAQPage, Question, WithContext } from "schema-dts";

interface RichTextChild {
  _type: string;
  text?: string;
}

interface RichTextBlock {
  _type: string;
  children?: RichTextChild[];
}

interface FaqInput {
  title?: string | null;
  richText?: RichTextBlock[] | null;
}

interface FaqCategoryInput {
  faqs?: FaqInput[] | null;
}

export interface FaqAccordionInput {
  categories?: FaqCategoryInput[] | null;
}

function extractPlainText(richText: RichTextBlock[]): string {
  return richText
    .flatMap((block) =>
      block._type === "block" && Array.isArray(block.children)
        ? [
            block.children
              .flatMap((child) =>
                child._type === "span" ? [child.text || ""] : [],
              )
              .join(""),
          ]
        : [],
    )
    .join(" ")
    .trim();
}

/**
 * Builds FAQPage JSON-LD from a faqAccordion block's data.
 *
 * PRECONDITION: `block` must already be stega-cleaned by the caller. This is a
 * pure serializer in a headless package and intentionally does not import
 * next-sanity's `stegaClean`; passing stega-encoded fields would leak invisible
 * characters into the emitted JSON-LD. The app boundary
 * (page-builder-json-ld.tsx) owns the cleaning.
 */
export function faqAccordionToJsonLd(
  block: FaqAccordionInput,
): WithContext<FAQPage> | null {
  // Serialize every question across all categories (that's what the UI shows).
  const sourceFaqs = (block.categories ?? []).flatMap(
    (category) => category.faqs ?? [],
  );

  const validFaqs = sourceFaqs.filter(
    (faq): faq is FaqInput & { title: string; richText: RichTextBlock[] } =>
      Boolean(faq.title && faq.richText),
  );

  if (validFaqs.length === 0) {
    return null;
  }

  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: validFaqs.map((faq): Question => ({
      "@type": "Question",
      name: faq.title,
      acceptedAnswer: {
        "@type": "Answer",
        text: extractPlainText(faq.richText),
      } satisfies Answer,
    })),
  };
}
