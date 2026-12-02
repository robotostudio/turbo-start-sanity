import { describe, expect, it } from "vitest";

import { normalizeMarkdownPath, prefersMarkdown } from "./markdown-path";

describe("normalizeMarkdownPath()", () => {
  it.each([
    ["/about.md", "/about"],
    ["about.md", "/about"],
    ["/blog/post/", "/blog/post"],
    ["/index.md", "/"],
    ["/index", "/"],
    ["/", "/"],
    ["  /about.md  ", "/about"],
    // Only a trailing `.md` is an extension.
    ["/docs.md/intro", "/docs.md/intro"],
    // Nested `index` is a real slug, not the homepage.
    ["/blog/index.md", "/blog/index"],
  ])("%j → %j", (raw, expected) => {
    expect(normalizeMarkdownPath(raw)).toBe(expected);
  });
});

describe("prefersMarkdown()", () => {
  it.each([
    ["text/markdown", true],
    ["TEXT/Markdown", true],
    ["text/html", false],
    ["", false],
    ["*/*", false],
    // Ties go to Markdown; a lower q loses.
    ["text/markdown, text/html", true],
    ["text/html, text/markdown;q=0.9", false],
    ["text/html;q=0.5, text/markdown;q=0.6", true],
    ["text/html;q=0.6, text/markdown;q=0.6", true],
    // q=0 means "not acceptable", even with nothing else listed.
    ["text/markdown;q=0", false],
    ["text/markdown;Q=0", false],
    // An out-of-range q is dropped rather than outranking every other type.
    ["text/markdown, text/html;q=2", true],
    ["text/markdown;q=2", false],
    ["text/markdown;q=abc", false],
  ])("%j → %s", (accept, expected) => {
    expect(prefersMarkdown(accept)).toBe(expected);
  });
});
