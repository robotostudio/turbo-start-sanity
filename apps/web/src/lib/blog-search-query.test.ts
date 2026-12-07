import { describe, expect, it } from "vitest";

import { MAX_SEARCH_LENGTH, parseBlogSearchParam } from "./blog-search-query";

describe("parseBlogSearchParam()", () => {
  it("caps an oversized query at MAX_SEARCH_LENGTH", () => {
    const result = parseBlogSearchParam("a".repeat(1024 * 1024));

    expect(result).toHaveLength(MAX_SEARCH_LENGTH);
  });

  it("uses only the first entry of a repeated param", () => {
    expect(parseBlogSearchParam(["first", "second"])).toBe("first");
  });

  it("trims whitespace before capping", () => {
    expect(parseBlogSearchParam("  sanity  ")).toBe("sanity");

    const padded = `${" ".repeat(200)}${"a".repeat(200)}`;

    expect(parseBlogSearchParam(padded)).toBe("a".repeat(MAX_SEARCH_LENGTH));
  });

  it("returns an empty string when there is no query", () => {
    expect(parseBlogSearchParam(undefined)).toBe("");
    expect(parseBlogSearchParam("")).toBe("");
    expect(parseBlogSearchParam([])).toBe("");
  });
});
