import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { blockSchemas } from "@workspace/sanity-blocks";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { BlockGrid } from "@/components/block-grid";
import { OptimisticBlockOrder } from "@/components/optimistic-block-order-loader";
import { PageBuilder } from "@/components/pagebuilder";
import { reorderBlockKeys } from "@/lib/block-order";
import type { PageBuilderBlock } from "@/types";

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
  const nextFn = code.indexOf("function ", fn + 1);
  const sw = fn < 0 ? -1 : code.indexOf("switch (", fn);
  // The switch must sit before the next function, or it belongs to another.
  if (sw < 0 || (nextFn >= 0 && sw > nextFn)) {
    throw new Error(`no switch in function ${functionName}`);
  }
  const open = code.indexOf("{", sw);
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

  it("refuses a function whose own body has no switch", () => {
    const source = `
      function dispatch(block) { return map[block._type]; }
      function other() { switch (x) { case "elsewhere": } }`;
    expect(() => casesIn(source, "dispatch")).toThrow(
      "no switch in function dispatch"
    );
  });

  it.each(Object.entries(DISPATCHERS))(
    "%s has a case for every block in blockSchemas",
    (name, file) => {
      const cases = casesIn(readFileSync(file, "utf8"), name);
      expect(blockNames.filter((name) => !cases.has(name))).toEqual([]);
    }
  );
});

vi.mock("@workspace/env/client", () => ({
  env: {
    NEXT_PUBLIC_SANITY_STUDIO_URL: "http://localhost:3333",
    NEXT_PUBLIC_SANITY_PROJECT_ID: "project",
    NEXT_PUBLIC_SANITY_DATASET: "dataset",
  },
}));

// The newsletter block reads its endpoint from the server env, which needs
// the site's secrets to validate. Mutable, so a test can set the endpoint.
const serverEnv = vi.hoisted((): { NEWSLETTER_SUBSCRIBE_URL?: string } => ({}));
vi.mock("@workspace/env/server", () => ({ env: serverEnv }));

const read = (file: string) => readFileSync(path.join(__dirname, file), "utf8");

describe("page builder client boundary", () => {
  it("renders blocks on the server, so no block ships through it", () => {
    expect(read("pagebuilder.tsx")).not.toMatch(/^\s*["']use client["']/m);
    expect(read("optimistic-block-order.tsx")).not.toContain(
      "@workspace/sanity-blocks"
    );
  });

  it("loads the optimistic reorder lazily, so visitors never download it", () => {
    // A static import from any module in the page graph would put it back
    // into the page's entry chunk, so only the `next/dynamic` loader may
    // name it.
    const importers = readdirSync(path.join(__dirname, ".."), {
      recursive: true,
      encoding: "utf8",
    }).filter(
      (file) =>
        /\.tsx?$/.test(file) &&
        !file.endsWith(".test.ts") &&
        readFileSync(path.join(__dirname, "..", file), "utf8").includes(
          '"@/components/optimistic-block-order"'
        )
    );
    expect(importers).toEqual([
      path.join("components", "optimistic-block-order-loader.tsx"),
    ]);
  });
});

// An unknown `_type` renders the fallback card, so no block component runs.
const blocks = (...keys: (string | undefined)[]) =>
  keys.map((_key) => ({
    _type: "unknown",
    _key,
  })) as unknown as PageBuilderBlock[];

const renderPageBuilder = (
  pageBuilder: PageBuilderBlock[],
  editable: boolean
) => PageBuilder({ pageBuilder, id: "doc", type: "page", editable });

describe("PageBuilder", () => {
  it("renders a visitor's page on the server, with no optimistic reorder", () => {
    const page = renderPageBuilder(blocks("a", "b"), false);
    expect(page?.type).not.toBe(OptimisticBlockOrder);
    expect(page?.type).toBe(BlockGrid);
  });

  it("hands an editor's page to the optimistic reorder", () => {
    const page = renderPageBuilder(blocks("a", "b"), true);
    expect(page?.type).toBe(OptimisticBlockOrder);
    expect(page?.props.initialKeys).toEqual(["a", "b"]);
  });

  it("keeps a `_key` that names an Object.prototype member", () => {
    const keys = ["constructor", "toString", "__proto__"];
    const page = renderPageBuilder(blocks(...keys), true);
    expect(page?.props.initialKeys).toEqual(keys);
  });

  it("never gives a key-less block the key of a real block", () => {
    const page = renderPageBuilder(
      blocks("unkeyed-1", undefined, "unkeyed-1", "unkeyed-3"),
      true
    );
    const keys: string[] = page?.props.initialKeys;
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys[0]).toBe("unkeyed-1");
    expect(keys[3]).toBe("unkeyed-3");
  });
});

describe("PageBuilder newsletter block", () => {
  const newsletter = [
    {
      _type: "subscribeNewsletter",
      _key: "nl",
      title: "Stay in the loop",
      helperText: [
        {
          _type: "block",
          _key: "h",
          children: [{ _type: "span", _key: "s", text: "One email a month." }],
        },
      ],
    },
  ] as unknown as PageBuilderBlock[];

  // A visitor's page renders to HTML whole; an editor's blocks are handed to
  // the client reorder, so render the block it was given.
  const render = (url: string | undefined, editable: boolean) => {
    serverEnv.NEWSLETTER_SUBSCRIBE_URL = url;
    const page = renderPageBuilder(newsletter, editable);
    return renderToStaticMarkup(editable ? page?.props.blocks[0] : page);
  };

  it("renders the sign-up form when an endpoint is configured", () => {
    const html = render("https://newsletter.example.com/subscribe", false);
    expect(html).toContain("<form");
    expect(html).toContain('name="email"');
    expect(html).toMatch(/One email a month/);
  });

  it("shows a visitor no form, note or helper text without an endpoint", () => {
    const html = render(undefined, false);
    expect(html).toMatch(/Stay in the loop/);
    expect(html).not.toContain("<form");
    expect(html).not.toContain("NEWSLETTER_SUBSCRIBE_URL");
    expect(html).not.toMatch(/One email a month/);
  });

  it("shows an editor the setup note and helper text without an endpoint", () => {
    const html = render(undefined, true);
    expect(html).toMatch(/Sign-up form hidden: set/);
    expect(html).toContain("NEWSLETTER_SUBSCRIBE_URL");
    expect(html).toMatch(/One email a month/);
    expect(html).not.toContain("<form");
  });
});

// The first block takes the page's h1 only where the page builder starts the
// page. The blog index renders it under its own h1, so no block may claim one.
describe("PageBuilder first block", () => {
  const heroes = [
    { _type: "hero", _key: "a", title: "One" },
    { _type: "hero", _key: "b", title: "Two" },
  ] as unknown as PageBuilderBlock[];

  const isFirstOf = (atPageTop?: boolean) => {
    const page = PageBuilder({
      pageBuilder: heroes,
      id: "doc",
      type: "page",
      editable: false,
      atPageTop,
    });
    const grid: Map<
      string,
      React.ReactElement<{ children: React.ReactElement<{ isFirst: boolean }> }>
    > = page?.props.blocks;
    return [...grid.values()].map(
      (block) => block.props.children.props.isFirst
    );
  };

  it("marks only the first block first at the top of the page", () => {
    expect(isFirstOf()).toEqual([true, false]);
  });

  it("marks no block first below another heading", () => {
    expect(isFirstOf(false)).toEqual([false, false]);
  });
});

describe("reorderBlockKeys", () => {
  const keys = ["a", "b", "c"];
  const action = (pageBuilder: unknown, id = "doc") => ({
    id,
    document: { pageBuilder },
  });

  it("takes the key order from the mutated document", () => {
    const next = action([{ _key: "c" }, { _key: "a" }, { _key: "b" }]);
    expect(reorderBlockKeys(keys, next, "doc")).toEqual(["c", "a", "b"]);
  });

  it("drops keys with no rendered block until revalidation", () => {
    const next = action([{ _key: "new" }, { _key: "b" }, null]);
    expect(reorderBlockKeys(keys, next, "doc")).toEqual(["b"]);
  });

  it("empties the list when the document has no blocks left", () => {
    expect(reorderBlockKeys(keys, action([]), "doc")).toEqual([]);
  });

  it("keeps one copy of a `_key` the mutated document repeats", () => {
    const next = action([{ _key: "a" }, { _key: "b" }, { _key: "a" }]);
    expect(reorderBlockKeys(keys, next, "doc")).toEqual(["a", "b"]);
  });

  it("ignores another document and a non-array page builder", () => {
    expect(reorderBlockKeys(keys, action([], "other"), "doc")).toBe(keys);
    expect(reorderBlockKeys(keys, action({ _key: "a" }), "doc")).toBe(keys);
  });
});
