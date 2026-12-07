import type { RichTextValue } from "@workspace/sanity-blocks/internal/rich-text";
import { RichText } from "@workspace/sanity-blocks/internal/rich-text";
import type { JSX } from "react";

import { FaqAccordionClient } from "./faq-accordion-client";
import type { ClientFaqCategory } from "./faq-accordion-client";

export interface FaqItem {
  _key?: string | null;
  _id: string;
  richText?: RichTextValue;
  title?: string | null;
}

export interface FaqCategory {
  _key?: string | null;
  title?: string | null;
  faqs?: FaqItem[] | null;
}

export interface FaqLink {
  _key?: string | null;
  description?: string | null;
  href?: string | null;
  openInNewTab?: boolean | null;
  title?: string | null;
}

export interface FaqAccordionProps {
  _key?: string;
  categories?: FaqCategory[] | null;
  eyebrow?: string | null;
  link?: FaqLink | null;
  subtitle?: string | null;
  title?: string | null;
}

// Renders each answer's rich text here, on the server, so the client
// component receives finished markup instead of Portable Text and the
// renderer behind it. Tabs, the open item and the ask row stay on the client.
function withRenderedAnswers(
  categories: FaqCategory[] | null | undefined,
): ClientFaqCategory[] {
  return (categories || []).map((category) => ({
    _key: category._key,
    title: category.title,
    // A FAQ is a reference: one that does not resolve (deleted, or not yet
    // published) projects to null, whatever the generated type says.
    faqs: (category.faqs || []).filter(Boolean).map((faq) => ({
      _id: faq._id,
      _key: faq._key,
      title: faq.title,
      answer:
        (faq.richText?.length ?? 0) > 0 ? (
          <RichText className="body-text" richText={faq.richText} />
        ) : null,
    })),
  }));
}

export function FaqAccordion({
  categories,
  ...props
}: Readonly<FaqAccordionProps>): JSX.Element {
  return (
    <FaqAccordionClient
      {...props}
      categories={withRenderedAnswers(categories)}
    />
  );
}
