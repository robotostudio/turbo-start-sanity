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

const COMMENTS = /\/\*[\s\S]*?\*\/|\/\/.*$/gm;

/** The `case "x":` labels of the switch inside `function <name>`, comments
 * ignored, so a case elsewhere in the file or commented out doesn't count. */
function casesIn(source: string, functionName: string) {
  const code = source.replace(COMMENTS, "");
  const fn = code.indexOf(`function ${functionName}(`);
  const open = code.indexOf("{", code.indexOf("switch (", fn));
  if (fn < 0 || open < 0) {
    throw new Error(`no switch in function ${functionName}`);
  }
  let depth = 0;
  let close = open;
  do {
    if (code[close] === "{") depth++;
    if (code[close] === "}") depth--;
    close++;
  } while (depth > 0 && close < code.length);
  const body = code.slice(open, close);
  return new Set(
    Array.from(body.matchAll(/case "(\w+)":/g), (match) => match[1])
  );
}

const blockNames = blockSchemas.map((schema) => schema.name);

describe("page builder block registry", () => {
  it("has blocks to check", () => {
    expect(blockNames.length).toBeGreaterThan(0);
  });

  it("counts only live cases inside the named function's switch", () => {
    const source = `
      function other() { switch (x) { case "elsewhere": } }
      function dispatch(block) {
        switch (block?._type) {
          case "live": { return 1; }
          // case "lineComment":
          /* case "blockComment": */
        }
      }
      const later = { case: 'case "afterSwitch":' };`;
    expect([...casesIn(source, "dispatch")]).toEqual(["live"]);
  });

  it.each(Object.entries(DISPATCHERS))(
    "%s has a case for every block in blockSchemas",
    (name, file) => {
      const cases = casesIn(readFileSync(file, "utf8"), name);
      expect(blockNames.filter((name) => !cases.has(name))).toEqual([]);
    }
  );
});
