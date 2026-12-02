import type { StringRule } from "sanity";

/**
 * Alt text is required once an image has an asset, unless the image carries
 * `decorative: true`, which renders it with `alt=""` so screen readers skip it.
 * Shared by every image field that asks for alt text.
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
