import {
  eyebrowToMarkdown,
  headingToMarkdown,
  joinSections,
} from "../internal/markdown";
import type { MarkdownBlock, MarkdownOptions } from "../internal/markdown";
import {
  escapeMarkdown,
  portableTextToMarkdown,
} from "../internal/portable-text-to-markdown";

export function subscribeNewsletterToMarkdown(
  block: MarkdownBlock,
  options: MarkdownOptions,
): string {
  const { testimonial } = block;

  const attribution = [testimonial?.authorName, testimonial?.authorRole]
    .flatMap((value) => {
      const text = value?.trim();

      return text ? [escapeMarkdown(text)] : [];
    })
    .join(", ");

  return joinSections([
    headingToMarkdown(block.title, 2),
    portableTextToMarkdown(block.subTitle, options),
    portableTextToMarkdown(block.helperText, options),
    eyebrowToMarkdown(testimonial?.eyebrow),
    portableTextToMarkdown(testimonial?.quote, options),
    attribution ? `— ${attribution}` : "",
  ]);
}
