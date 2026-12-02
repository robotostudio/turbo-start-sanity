import { describe, expect, it, vi } from "vitest";

// A self-hosted site: the canonical origin is set, the Vercel vars are not.
vi.mock("@workspace/env/client", () => ({
  env: {
    NEXT_PUBLIC_SITE_URL: "https://example.com",
    NEXT_PUBLIC_VERCEL_ENV: "development",
    NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL: "http://localhost:3000",
    NEXT_PUBLIC_VERCEL_URL: "http://localhost:3000",
  },
}));

vi.mock("@workspace/sanity/client", () => ({ urlFor: vi.fn() }));

const { blogIndexToMarkdown } = await import("./markdown");

describe("markdown links", () => {
  it("absolutize against NEXT_PUBLIC_SITE_URL, like llms.txt", () => {
    const md = blogIndexToMarkdown({ title: "Blog" }, [
      { title: "First post", slug: "/blog/first-post" },
    ]);
    expect(md).toContain("[First post](https://example.com/blog/first-post)");
    expect(md).not.toContain("localhost");
  });
});
