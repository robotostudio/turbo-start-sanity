import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";

import type { Blog } from "@/types";

vi.mock("@workspace/env/client", () => ({
  env: {
    NEXT_PUBLIC_SANITY_PROJECT_ID: "test-project-id",
    NEXT_PUBLIC_SANITY_DATASET: "production",
  },
}));

const { FeaturedBlogCard } = await import("@/components/blog-card");

const blog = {
  _id: "post",
  title: "Post",
  slug: "/blog/post",
  publishedAt: null,
  description: null,
  category: null,
  authors: null,
  image: {
    id: "image-abc123def456-1200x800-png",
    preview: "data:image/svg+xml;base64,AAAA",
  },
} as unknown as Blog;

test("only the priority featured card asks for its image eagerly", () => {
  const first = renderToStaticMarkup(<FeaturedBlogCard blog={blog} priority />);
  const second = renderToStaticMarkup(<FeaturedBlogCard blog={blog} />);

  expect(first).toContain('fetchPriority="high"');
  expect(first).toContain('loading="eager"');

  expect(second).not.toContain('fetchPriority="high"');
  expect(second).toContain('loading="lazy"');
  expect(second).toContain("data-lqip");
});

test.each([
  ["an unsafe slug", "data:text/html,x"],
  ["no slug", null],
])("a blog card with %s shows its title with no link", (_, slug) => {
  const html = renderToStaticMarkup(
    <FeaturedBlogCard blog={{ ...blog, slug } as Blog} />
  );

  expect(html).toContain("Post");
  expect(html).not.toMatch(/<a[^>]*href=/);
});
