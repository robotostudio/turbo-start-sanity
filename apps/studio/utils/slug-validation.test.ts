import type { ValidationContext } from "sanity";
import { describe, expect, it, vi } from "vitest";

import { generateSlugFromTitle } from "./slug-generation";
import {
  createSlugErrorValidator,
  createSlugUniqueValidator,
  createSlugWarningValidator,
  getDocumentTypeConfig,
} from "./slug-validation";

const errorsFor = (docType: string, slug: string | undefined) =>
  createSlugErrorValidator(getDocumentTypeConfig(docType))(
    slug ? { current: slug } : undefined,
  );

const warningsFor = (slug: string) =>
  createSlugWarningValidator(getDocumentTypeConfig("page"))({ current: slug });

describe("slug error validator", () => {
  it.each([
    ["page", "/about"],
    ["page", "/about/team"],
    ["blog", "/blog/my-post"],
    ["blogIndex", "/blog"],
    ["homePage", "/"],
    ["faq", "/faq-entry"],
  ])("accepts %s slug %s", (docType, slug) => {
    expect(errorsFor(docType, slug)).toBe(true);
  });

  it.each([
    ["page", undefined, "Slug must have a value"],
    ["page", "   ", "Slug must have a value"],
    ["page", "about", "URL path must start with a forward slash (/)"],
    ["faq", "faq-entry", "URL path must start with a forward slash (/)"],
    ["page", "/about/", "URL path must not end with a forward slash (/)"],
    [
      "page",
      "/about//team",
      "Multiple consecutive slashes (//) are not allowed.",
    ],
    ["page", "/my page", "No spaces. Use hyphens instead."],
    ["page", "/my_page", "Underscores aren't allowed. Use hyphens instead."],
    ["page", "/-page", "Slug can't start or end with a hyphen."],
    ["page", "/page-", "Slug can't start or end with a hyphen."],
    ["page", "/my--page", "Use only one hyphen between words."],
    [
      "page",
      "/About",
      "Only lowercase letters, numbers, and hyphens are allowed.",
    ],
    [
      "page",
      "/api/hook",
      'Pages cannot use "/api" prefix - reserved for API routes',
    ],
    ["homePage", "/home", "Home page must be exactly '/'"],
    ["blogIndex", "/blogs", "Blog index must be exactly '/blog'"],
    ["blog", "/blog/a/b", "Blog post URLs must have 2 segments"],
    ["blog", "/news/my-post", 'Blog post URLs must start with "/blog/"'],
  ])("rejects %s slug %j", (docType, slug, message) => {
    expect(errorsFor(docType, slug)).toBe(message);
  });

  it("reports every distinct problem, once each", () => {
    expect(errorsFor("page", "/my_page/your_page/")).toBe(
      [
        "URL path must not end with a forward slash (/)",
        "Underscores aren't allowed. Use hyphens instead.",
      ].join("; "),
    );
  });
});

describe("slug warning validator", () => {
  it.each([
    ["/ab", "Slug must be at least 3 characters long."],
    [`/${"a".repeat(61)}`, "Slug can't be longer than 60 characters."],
  ])("warns about %s", (slug, message) => {
    expect(warningsFor(slug)).toBe(message);
  });

  it.each(["/abc", `/${"a".repeat(60)}`])("passes %s", (slug) => {
    expect(warningsFor(slug)).toBe(true);
  });
});

describe("slug unique validator", () => {
  const contextFor = (taken: number) => {
    const fetch = vi
      .fn<(query: string, params: Record<string, string>) => Promise<number>>()
      .mockResolvedValue(taken);

    // SAFETY: a partial fake; the validator reads only document._id and getClient().fetch.
    // oxlint-disable-next-line roboto/no-chained-type-assertions, typescript/no-unsafe-type-assertion -- a partial fake; the validator reads only document._id and getClient().fetch
    const context = {
      document: { _id: "drafts.abc", _type: "page" },
      getClient: () => ({ fetch }),
    } as unknown as ValidationContext;

    return { context, fetch };
  };

  it("rejects a slug another document already uses", async () => {
    const { context } = contextFor(1);

    await expect(
      createSlugUniqueValidator()({ current: "/about" }, context),
    ).resolves.toBe(
      "“/about” is already used by another document. URLs must be unique.",
    );
  });

  it("accepts a free slug, excluding the document's own draft and published copies", async () => {
    const { context, fetch } = contextFor(0);

    await expect(
      createSlugUniqueValidator()({ current: "/about" }, context),
    ).resolves.toBe(true);
    expect(fetch.mock.calls[0]?.[1]).toStrictEqual({
      draft: "drafts.abc",
      published: "abc",
      slug: "/about",
    });
  });

  it("skips the lookup when the slug is empty", async () => {
    const { context, fetch } = contextFor(1);

    await expect(createSlugUniqueValidator()(undefined, context)).resolves.toBe(
      true,
    );
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe("slug from title", () => {
  it.each([
    ["Hello World", "page", undefined, "/hello-world"],
    ["Hello World", "page", "/old", "/hello-world"],
    ["Hello World", "page", "/about/old", "/about/hello-world"],
    ["Hello World", "page", "/a/b/old", "/a/b/hello-world"],
    ["Hello World", "blog", undefined, "/blog/hello-world"],
    ["Jane Doe", "author", undefined, "/author/jane-doe"],
    ["Anything", "homePage", undefined, "/"],
    ["Anything", "blogIndex", undefined, "/blog"],
    ["Café & Crème!", "faq", undefined, "/cafe-and-creme"],
    ["   ", "page", undefined, ""],
    ["!!!", "page", undefined, ""],
  ])("%j as %s (current %s) → %j", (title, docType, current, expected) => {
    expect(generateSlugFromTitle(title, docType, current)).toBe(expected);
  });
});
