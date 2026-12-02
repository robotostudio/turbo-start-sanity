import { describe, expect, it, vi } from "vitest";

// oxlint-disable-next-line roboto/no-module-mocking, vitest/prefer-import-in-mock -- getBaseUrl reads @workspace/env/client directly; a one-key env fails the typed form
vi.mock("@workspace/env/client", () => ({
  env: { NEXT_PUBLIC_VERCEL_ENV: "development" },
}));

// oxlint-disable-next-line roboto/no-module-mocking, vitest/prefer-import-in-mock -- the route imports its queries directly; a plain string fails the typed defineQuery literal
vi.mock("@workspace/sanity/query", () => ({
  queryGlobalSeoSettings: "settings",
  querySitemapData: "sitemap",
}));

/** What groq-js gives `querySitemapData` for a post imported with no title. */
const SITEMAP = {
  slugPages: [],
  blogPages: [
    {
      slug: "/blog/imported-post",
      lastModified: "2026-01-02T00:00:00Z",
      title: null,
    },
    {
      slug: "/blog/titled",
      lastModified: "2026-01-02T00:00:00Z",
      title: "Titled",
    },
  ],
};

// The route awaits it, so a plain result stands in for the resolved one.
const sanityFetch = vi.fn<(options: { query: string }) => { data: unknown }>(
  ({ query }) => ({ data: query === "sitemap" ? SITEMAP : null }),
);

// oxlint-disable-next-line roboto/no-module-mocking, vitest/prefer-import-in-mock -- the route imports sanityFetch directly; a stub of the generic sanityFetch fails the typed form
vi.mock("@workspace/sanity/live", () => ({ sanityFetch }));

const { GET } = await import("./route");

describe("the /llms.txt GET handler", () => {
  it("titles a post with no title from its slug", async () => {
    const response = await GET();
    const body = await response.text();

    expect(body).toContain(
      "- [Blog / Imported Post](http://localhost:3000/blog/imported-post.md)",
    );
    expect(body).toContain("- [Titled](http://localhost:3000/blog/titled.md)");
    expect(body).not.toContain("[null]");
  });
});
