import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

import { BlockGrid } from "@/components/block-grid";
import { OptimisticBlockOrder } from "@/components/optimistic-block-order-loader";
import { PageBuilder } from "@/components/pagebuilder";
import { reorderBlockKeys } from "@/lib/block-order";
import type { PageBuilderBlock } from "@/types";

vi.mock("@workspace/env/client", () => ({
  env: {
    NEXT_PUBLIC_SANITY_STUDIO_URL: "http://localhost:3333",
    NEXT_PUBLIC_SANITY_PROJECT_ID: "project",
    NEXT_PUBLIC_SANITY_DATASET: "dataset",
  },
}));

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
