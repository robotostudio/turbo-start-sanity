import type { StringRule } from "sanity";

/**
 * Alt text is required once an image has an asset. Images that offer a
 * `decorative` toggle (the rich-text inline image) skip the rule when it is on,
 * and render with `alt=""` so screen readers skip them.
 */
export const altTextRule = (rule: StringRule): StringRule =>
  rule.custom((value, { parent }) => {
    const hasAsset =
      parent instanceof Object && "asset" in parent && Boolean(parent.asset);

    const decorative =
      parent instanceof Object &&
      "decorative" in parent &&
      parent.decorative === true;

    if (!hasAsset || decorative) {
      return true;
    }

    return value?.trim() ? true : "Alt text is required when an image is set";
  });
