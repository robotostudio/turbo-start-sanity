import { describe, expect, it } from "vitest";

import { locations } from "@/location";
import schema from "@/schema.json";

type Doc = Record<string, string | undefined>;

function hrefsFor(type: string, doc: Doc | null) {
  const resolver = (locations as Record<string, unknown>)[type] as
    | { resolve?: (doc: Doc | null) => unknown }
    | undefined;
  const state = resolver?.resolve?.(doc) as
    | { locations?: { href: string }[] }
    | undefined;
  return state?.locations?.map(({ href }) => href);
}

describe("Presentation locations", () => {
  it("keys every resolver on a real schema type", () => {
    // schema.json is the committed `sanity schema extract` output.
    const typeNames = new Set(schema.map(({ name }) => name));
    for (const type of Object.keys(locations)) {
      expect(typeNames, `"${type}" is not a schema type`).toContain(type);
    }
  });

  it("resolves the home page to /", () => {
    expect(hrefsFor("homePage", { title: "Home", slug: "/" })).toEqual(["/"]);
  });

  it("resolves the blog index to /blog", () => {
    expect(hrefsFor("blogIndex", { title: "Blog", slug: "/blog" })).toEqual([
      "/blog",
    ]);
  });

  it("uses the slug as the href, leading slash included", () => {
    expect(hrefsFor("page", { title: "About", slug: "/about" })).toEqual([
      "/about",
    ]);
    expect(hrefsFor("blog", { title: "Post", slug: "/blog/post" })).toEqual([
      "/blog/post",
      "/blog",
    ]);
  });

  it("never builds an undefined href when the slug is missing", () => {
    expect(hrefsFor("page", { title: "Draft" })).toEqual([]);
    expect(hrefsFor("blog", { title: "Draft" })).toEqual(["/blog"]);
    expect(hrefsFor("page", null)).toEqual([]);
  });
});
