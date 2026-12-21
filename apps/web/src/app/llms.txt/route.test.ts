import { describe, expect, it, vi } from "vitest";

// oxlint-disable-next-line vitest/prefer-import-in-mock -- getBaseUrl reads @workspace/env/client directly; a one-key env fails the typed form
vi.mock("@workspace/env/client", () => ({
  env: { NEXT_PUBLIC_VERCEL_ENV: "development" },
}));

// oxlint-disable-next-line vitest/prefer-import-in-mock -- the route imports its queries directly; a plain string fails the typed defineQuery literal
vi.mock("@workspace/sanity/query", () => ({
  queryGlobalSeoSettings: "settings",
  querySitemapData: "sitemap",
}));

/** What groq-js gives `querySitemapData`: a post imported with no title, and
 * editor text that tries to break out of its Markdown link. */
const SITEMAP = {
  slugPages: [{ slug: "/about" }],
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
    {
      slug: "/blog/a) [x](javascript:alert(1)",
      lastModified: "2026-01-02T00:00:00Z",
      title: "Evil] [x](javascript:alert(2)",
    },
  ],
};

const SETTINGS = {
  siteTitle: "Site [x](javascript:alert(3))",
  siteDescription: "Hi [click](javascript:alert(4))\n# Not a heading",
};

// The route awaits it, so a plain result stands in for the resolved one.
const sanityFetch = vi.fn<(options: { query: string }) => { data: unknown }>(
  ({ query }) => ({ data: query === "sitemap" ? SITEMAP : SETTINGS }),
);

// oxlint-disable-next-line vitest/prefer-import-in-mock -- the route imports sanityFetch directly; a stub of the generic sanityFetch fails the typed form
vi.mock("@workspace/sanity/live", () => ({ sanityFetch }));

const { GET } = await import("./route");

async function llmsTxt() {
  const response = await GET();

  return response.text();
}

describe("the /llms.txt GET handler", () => {
  it("leaves out a home page and blog index marked noindex, as the sitemap does", async () => {
    // The route asks for Settings first, then the index.
    sanityFetch.mockReturnValueOnce({ data: SETTINGS }).mockReturnValueOnce({
      data: {
        ...SITEMAP,
        homePage: { lastModified: "2026-01-02T00:00:00Z", seoNoIndex: true },
        blogIndex: { lastModified: "2026-01-02T00:00:00Z", seoNoIndex: true },
      },
    });

    const body = await llmsTxt();

    expect(body).not.toContain("- [Home](http://localhost:3000/index.md)");
    expect(body).not.toContain("- [Blog](http://localhost:3000/blog.md)");
    expect(body).toContain("- [About](http://localhost:3000/about.md)");
  });

  it("lists the home page and blog index when they are indexable", async () => {
    const body = await llmsTxt();

    expect(body).toContain("- [Home](http://localhost:3000/index.md)");
    expect(body).toContain("- [Blog](http://localhost:3000/blog.md)");
  });

  it("heads the file with the site's domain when Settings has no site title", async () => {
    // The route asks for Settings first, then the index.
    sanityFetch.mockReturnValueOnce({ data: null });

    const body = await llmsTxt();

    expect(body.split("\n", 1)).toStrictEqual(["# localhost:3000"]);
  });

  it("titles a post with no title from its slug", async () => {
    const body = await llmsTxt();

    expect(body).toContain(
      "- [Blog / Imported Post](http://localhost:3000/blog/imported-post.md)",
    );
    expect(body).toContain("- [Titled](http://localhost:3000/blog/titled.md)");
    expect(body).not.toContain("[null]");
  });

  it("keeps every link inside its own target and label", async () => {
    const body = await llmsTxt();

    expect(body).toContain("- [About](http://localhost:3000/about.md)");
    // The title's `]` is escaped, so it cannot end the label, and the slug's
    // `)` sits inside the `<...>` target, so it cannot end the target.
    expect(body).toContain(
      `${String.raw`- [Evil\] \[x\](javascript:alert(2)](<`}http://localhost:3000/blog/a) [x](javascript:alert(1).md>)`,
    );
  });

  it("escapes the site title and description", async () => {
    const body = await llmsTxt();

    expect(body).toContain(String.raw`# Site \[x\](javascript:alert(3))`);
    expect(body).toContain(
      String.raw`> Hi \[click\](javascript:alert(4)) \# Not a heading`,
    );
  });
});
