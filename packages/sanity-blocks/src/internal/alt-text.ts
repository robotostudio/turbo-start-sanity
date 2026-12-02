import type { StringRule } from "sanity";

/**
 * Alt text is required once an image has an asset. Images that offer a
 * `decorative` toggle (the rich-text inline image) skip the rule when it is on,
 * and render with `alt=""` so screen readers skip them.
 */
export const altTextRule = (rule: StringRule) =>
  rule.custom((value, context) => {
    const parent = context.parent as
      | { asset?: unknown; decorative?: boolean }
      | undefined;
    if (!parent?.asset || parent.decorative) {
      return true;
    }
    return value?.trim() ? true : "Alt text is required when an image is set";
  });
