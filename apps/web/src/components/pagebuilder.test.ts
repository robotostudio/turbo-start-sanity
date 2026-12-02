import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { reorderBlockKeys } from "@/lib/block-order";

const read = (file: string) => readFileSync(path.join(__dirname, file), "utf8");

describe("page builder client boundary", () => {
  it("renders blocks on the server, so no block ships through it", () => {
    expect(read("pagebuilder.tsx")).not.toMatch(/^\s*["']use client["']/m);
    expect(read("optimistic-block-order.tsx")).not.toContain(
      "@workspace/sanity-blocks"
    );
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

  it("ignores another document and a non-array page builder", () => {
    expect(reorderBlockKeys(keys, action([], "other"), "doc")).toBe(keys);
    expect(reorderBlockKeys(keys, action({ _key: "a" }), "doc")).toBe(keys);
  });
});
