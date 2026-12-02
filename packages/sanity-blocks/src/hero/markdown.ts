import {
  buttonsToMarkdown,
  eyebrowToMarkdown,
  headingToMarkdown,
  imageToMarkdown,
  joinSections,
  muxVideoToMarkdown,
} from "../internal/markdown";
import type {
  MarkdownBlock,
  MarkdownOptions,
  MarkdownVideoVariant,
} from "../internal/markdown";
import { portableTextToMarkdown } from "../internal/portable-text-to-markdown";
import { isMuxPath, mediaTypeOf } from "./media-type";

export function heroToMarkdown(
  block: MarkdownBlock,
  options: MarkdownOptions,
): string {
  // A whole variant at a time, matching `stillOf` on the rendered hero.
  // Mixing one theme's poster with the other's clip would put a different
  // image in `.md` than on the page. The Mux still is reachable only on the
  // Mux path, for the same reason the rendered hero gates it.
  const stillOf = (variant?: MarkdownVideoVariant | null) => {
    if (variant?.poster) {
      return imageToMarkdown(variant.poster, options);
    }

    return isMuxPath(mediaTypeOf(variant))
      ? muxVideoToMarkdown(variant?.mux, block.title)
      : "";
  };

  return joinSections([
    eyebrowToMarkdown(block.badge),
    headingToMarkdown(block.title, 2),
    portableTextToMarkdown(block.richText, options),
    stillOf(block.video?.light) || stillOf(block.video?.dark),
    buttonsToMarkdown(block.buttons, options),
  ]);
}
