import { describe, expect, it, vi } from "vitest";

vi.mock("@workspace/env/client", () => ({
  env: {
    NEXT_PUBLIC_SANITY_PROJECT_ID: "test-project-id",
    NEXT_PUBLIC_SANITY_DATASET: "production",
  },
}));

const { blogIndexToMarkdown } = await import("@/lib/markdown");

describe("blogIndexToMarkdown", () => {
  it("drops the target of a post whose slug the site would not link", () => {
    const md = blogIndexToMarkdown(
      { title: "Blog" } as never,
      [{ title: "Evil", slug: "javascript:alert(1)" }] as never
    );

    expect(md).toContain("- [Evil]()");
  });
});
