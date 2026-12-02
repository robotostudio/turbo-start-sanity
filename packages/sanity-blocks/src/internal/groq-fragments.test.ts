import { readFileSync } from "node:fs";
import { richTextFragment } from "@workspace/sanity-blocks/internal/groq-fragments";

// `packages/sanity/src/query.ts` keeps its own copy of the rich-text
// projection, and it is the one the blog and page queries run.
const queryTs = readFileSync(
  new URL("../../../sanity/src/query.ts", import.meta.url),
  "utf8"
);

/** The `"alt": ...` projection inside a rich-text `_type == "image"` branch. */
function richTextImageAlt(source: string) {
  const branch = source.split(`_type == "image" => {`)[1] ?? "";
  // Up to the next projected key, so a multi-line `coalesce(...)` is read
  // whole; through `${...}` too, since query.ts is read as raw source.
  const fields = branch.includes("${richTextImageFields}")
    ? (source.split("const richTextImageFields")[1] ?? "")
    : branch;
  return fields.match(/"alt":\s*([\s\S]*?),\s*\n\s*(?:"|hotspot)/)?.[1]?.trim();
}

describe.each([
  { name: "groq-fragments.ts", source: richTextFragment },
  { name: "query.ts", source: queryTs },
])("$name rich-text image alt", ({ source }) => {
  test("is the editor's alt, or empty when decorative", () => {
    expect(richTextImageAlt(source)).toBe(
      `select(decorative == true => "", alt)`
    );
  });

  test("never falls back to the caption", () => {
    expect(richTextImageAlt(source)).not.toMatch(/caption/);
  });
});
