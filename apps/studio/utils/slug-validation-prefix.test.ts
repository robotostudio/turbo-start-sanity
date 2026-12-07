import { describe, expect, it } from "vitest";

import {
  createSlugErrorValidator,
  getDocumentTypeConfig,
} from "@/utils/slug-validation";

const validatePage = createSlugErrorValidator(getDocumentTypeConfig("page"));

const validateBlog = createSlugErrorValidator(getDocumentTypeConfig("blog"));

describe("page slug reserved prefixes", () => {
  it.each(["/blogging", "/apiary", "/authority", "/administration"])(
    "accepts %s, which only starts with a reserved word",
    (current) => {
      expect(validatePage({ current })).toBe(true);
    },
  );

  it.each([
    ["/blog", "/blog"],
    ["/blog/x", "/blog"],
    ["/api/x", "/api"],
    ["/author/jane", "/author"],
    ["/admin", "/admin"],
  ])("refuses %s, under the reserved %s path", (current, prefix) => {
    expect(validatePage({ current })).toContain(`"${prefix}" prefix`);
  });

  it("refuses /index, which collides with the home page's /index.md", () => {
    expect(validatePage({ current: "/index" })).toBe(
      'Pages cannot use "/index" - reserved for the home page\'s Markdown URL (/index.md)',
    );
  });

  it.each(["/indexing", "/index/about", "/about/index"])(
    "accepts %s, which /index.md does not claim",
    (current) => {
      expect(validatePage({ current })).toBe(true);
    },
  );
});

describe("blog slug required prefix", () => {
  it("refuses /blogx/post, which only starts with blog", () => {
    expect(validateBlog({ current: "/blogx/post" })).toContain(
      'must start with "/blog/"',
    );
  });

  it("accepts /blog/post", () => {
    expect(validateBlog({ current: "/blog/post" })).toBe(true);
  });
});
