import { richTextFragment } from "@workspace/sanity-blocks/internal/groq-fragments";

/** The `"alt": ...` projection inside the fragment's `_type == "image"` branch. */
function richTextImageAlt() {
  const branch = richTextFragment.split(`_type == "image" => {`)[1] ?? "";
  // Up to the next projected key, so a multi-line `coalesce(...)` is read whole.
  return branch.match(/"alt":\s*([\s\S]*?),\s*\n\s*(?:"|hotspot)/)?.[1]?.trim();
}

test("a rich-text image's alt is the editor's alt, or empty when decorative", () => {
  expect(richTextImageAlt()).toBe(`select(decorative == true => "", alt)`);
});

test("a rich-text image's alt never falls back to its caption", () => {
  expect(richTextImageAlt()).not.toMatch(/caption/);
});
