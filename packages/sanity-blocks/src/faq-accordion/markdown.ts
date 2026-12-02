import {
  eyebrowToMarkdown,
  headingToMarkdown,
  joinSections,
  mdLink,
} from "../internal/markdown";
import type { MarkdownBlock, MarkdownOptions } from "../internal/markdown";
import {
  escapeMarkdown,
  portableTextToMarkdown,
} from "../internal/portable-text-to-markdown";

export function faqAccordionToMarkdown(
  block: MarkdownBlock,
  options: MarkdownOptions,
): string {
  const faqs = (block.categories ?? [])
    .flatMap((category) => category?.faqs ?? [])
    .filter((faq) => faq?.title)
    .map((faq) =>
      joinSections([
        headingToMarkdown(faq.title, 3),
        portableTextToMarkdown(faq.richText, options),
      ]),
    );

  const { link } = block;
  const linkLabel = (link?.description || link?.title || "").trim();
  const linkMarkdown = linkLabel ? mdLink(linkLabel, link?.href, options) : "";

  const subtitle = (block.subtitle ?? "").trim();

  return joinSections([
    eyebrowToMarkdown(block.eyebrow),
    headingToMarkdown(block.title, 2),
    subtitle ? escapeMarkdown(subtitle) : "",
    ...faqs,
    linkMarkdown,
  ]);
}
