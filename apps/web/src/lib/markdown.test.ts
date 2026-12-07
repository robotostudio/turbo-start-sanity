import { describe, expect, it, vi } from "vitest";

// oxlint-disable-next-line vitest/prefer-import-in-mock -- the image helpers read @workspace/env/client directly; a two-key env fails the typed form
vi.mock("@workspace/env/client", () => ({
  env: {
    NEXT_PUBLIC_SANITY_PROJECT_ID: "test-project-id",
    NEXT_PUBLIC_SANITY_DATASET: "production",
  },
}));

const { blogIndexToMarkdown } = await import("@/lib/markdown");

describe("blogIndexToMarkdown", () => {
  it("drops the target of a post whose slug the site would not link", () => {
    const md = blogIndexToMarkdown({ title: "Blog" }, [
      { title: "Evil", slug: "javascript:alert(1)" },
    ]);

    expect(md).toContain("- [Evil]()");
  });
});
