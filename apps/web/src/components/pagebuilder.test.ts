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
    "../../../../packages/sanity-blocks/src/internal/page-builder-to-markdown.ts",
  ),
};

const COMMENTS = /\/\*[\s\S]*?\*\/|\/\/.*$/gmu;

/** The `case "x":` labels of the switch inside `function <name>`, comments
 * ignored, so a case elsewhere in the file or commented out doesn't count. */
function casesIn(source: string, functionName: string) {
  const code = source.replaceAll(COMMENTS, "");
  const fn = code.indexOf(`function ${functionName}(`);
  const nextFn = code.indexOf("function ", fn + 1);
  const sw = fn === -1 ? -1 : code.indexOf("switch (", fn);

  // The switch must sit before the next function, or it belongs to another.
  if (sw < 0 || (nextFn !== -1 && sw > nextFn)) {
    throw new Error(`no switch in function ${functionName}`);
  }

  const open = code.indexOf("{", sw);
  let depth = 0;
  let close = open;

  do {
    if (code[close] === "{") {
      depth += 1;
    }

    if (code[close] === "}") {
      depth -= 1;
    }

    close += 1;
  } while (depth > 0 && close < code.length);

  const body = code.slice(open, close);

  return new Set(
    Array.from(body.matchAll(/case "(\w+)":/gu), (match) => match[1]),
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

    expect([...casesIn(source, "dispatch")]).toStrictEqual(["live"]);
  });

  it("refuses a function whose own body has no switch", () => {
    const source = `
      function dispatch(block) { return map[block._type]; }
      function other() { switch (x) { case "elsewhere": } }`;

    expect(() => casesIn(source, "dispatch")).toThrow(
      "no switch in function dispatch",
    );
  });

  it.each(Object.entries(DISPATCHERS))(
    "%s has a case for every block in blockSchemas",
    (name, file) => {
      const cases = casesIn(readFileSync(file, "utf8"), name);

      expect(
        blockNames.filter((blockName) => !cases.has(blockName)),
      ).toStrictEqual([]);
    },
  );
});
