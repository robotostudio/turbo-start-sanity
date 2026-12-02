import { readFileSync } from "node:fs";
import path from "node:path";
import { blockSchemas } from "@workspace/sanity-blocks";
import { describe, expect, it } from "vitest";

// Both dispatchers fall through to a blank default, so a block missing from
// either one renders nothing (or an empty `.md` section) instead of failing.
const DISPATCHERS = {
  renderBlockComponent: path.join(import.meta.dirname, "pagebuilder.tsx"),
  blockToMarkdown: path.resolve(
    import.meta.dirname,
    "../../../../packages/sanity-blocks/src/internal/page-builder-to-markdown.ts"
  ),
};

function casesIn(file: string) {
  const source = readFileSync(file, "utf8");
  return new Set(
    Array.from(source.matchAll(/case "(\w+)":/g), (match) => match[1])
  );
}

const blockNames = blockSchemas.map((schema) => schema.name);

describe("page builder block registry", () => {
  it("has blocks to check", () => {
    expect(blockNames.length).toBeGreaterThan(0);
  });

  it.each(Object.entries(DISPATCHERS))(
    "%s has a case for every block in blockSchemas",
    (_name, file) => {
      const cases = casesIn(file);
      expect(blockNames.filter((name) => !cases.has(name))).toEqual([]);
    }
  );
});
