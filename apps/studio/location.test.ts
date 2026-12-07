import { describe, expect, it } from "vitest";

import { locations } from "@/location";
import schema from "@/schema.json";

interface Doc {
  title?: string;
  slug?: string;
}

function hrefsFor(type: keyof typeof locations, doc: Doc | null) {
  const resolver = locations[type];

  // An entry is a resolver, or a fixed state that Presentation shows as is.
  const state =
    "resolve" in resolver
      ? resolver.resolve(doc && { title: doc.title, slug: doc.slug })
      : resolver;

  return state?.locations?.map(({ href }) => href);
}

describe("the Presentation locations", () => {
  it("keys every resolver on a real schema type", () => {
    // schema.json is the committed `sanity schema extract` output.
    const typeNames = new Set(schema.map(({ name }) => name));

    for (const type of Object.keys(locations)) {
      expect(typeNames, `"${type}" is not a schema type`).toContain(type);
    }
  });

  it("resolves the home page to /", () => {
    expect(hrefsFor("homePage", { title: "Home" })).toStrictEqual(["/"]);
  });

  it("resolves the blog index to /blog", () => {
    expect(hrefsFor("blogIndex", { title: "Blog" })).toStrictEqual(["/blog"]);
  });

  it("uses the slug as the href, leading slash included", () => {
    expect(hrefsFor("page", { title: "About", slug: "/about" })).toStrictEqual([
      "/about",
    ]);
    expect(
      hrefsFor("blog", { title: "Post", slug: "/blog/post" }),
    ).toStrictEqual(["/blog/post", "/blog"]);
  });

  it("never builds an undefined href when the slug is missing", () => {
    expect(hrefsFor("page", { title: "Draft" })).toStrictEqual([]);
    expect(hrefsFor("blog", { title: "Draft" })).toStrictEqual(["/blog"]);
    expect(hrefsFor("page", null)).toStrictEqual([]);
  });
});
