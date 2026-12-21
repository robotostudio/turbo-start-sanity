import { beforeEach, describe, expect, it, vi } from "vitest";

// oxlint-disable-next-line vitest/prefer-import-in-mock -- sitemap.ts reads @workspace/env/client through getBaseUrl; a one-key env fails the typed form
vi.mock("@workspace/env/client", () => ({
  env: { NEXT_PUBLIC_VERCEL_ENV: "development" },
}));

// oxlint-disable-next-line vitest/prefer-import-in-mock -- sitemap.ts imports its query directly; a plain string fails the typed defineQuery literal
vi.mock("@workspace/sanity/query", () => ({ querySitemapData: "sitemap" }));

/** The rows the sitemap query returns, as far as the route reads them. */
interface SitemapData {
  homePage: { lastModified: string; seoNoIndex: boolean | null } | null;
  blogIndex: { lastModified: string; seoNoIndex: boolean | null } | null;
  slugPages: { slug: string; lastModified: string }[];
  blogPages: { slug: string; lastModified: string }[];
}

const sanityFetchMetadata = vi.fn<() => Promise<{ data: SitemapData }>>();

// oxlint-disable-next-line vitest/prefer-import-in-mock -- sitemap.ts imports sanityFetchMetadata directly; a stub of the generic fetcher fails the typed form
vi.mock("@workspace/sanity/live", () => ({ sanityFetchMetadata }));

const { default: sitemap } = await import("./sitemap");

const HOME_EDIT = "2026-11-01T10:00:00Z";

const BLOG_EDIT = "2026-11-02T10:00:00Z";

function dataWith(overrides: Partial<SitemapData>) {
  const data: SitemapData = {
    homePage: { lastModified: HOME_EDIT, seoNoIndex: null },
    blogIndex: { lastModified: BLOG_EDIT, seoNoIndex: false },
    slugPages: [{ slug: "/about", lastModified: HOME_EDIT }],
    blogPages: [{ slug: "/blog/hello", lastModified: BLOG_EDIT }],
    ...overrides,
  };

  return { data };
}

describe("sitemap", () => {
  beforeEach(() => {
    sanityFetchMetadata.mockReset();
  });

  it("dates / and /blog to their own last edit, not the request", async () => {
    sanityFetchMetadata.mockResolvedValue(dataWith({}));

    const entries = await sitemap();
    const byUrl = new Map(entries.map((entry) => [entry.url, entry]));

    expect(byUrl.get("http://localhost:3000")?.lastModified).toStrictEqual(
      new Date(HOME_EDIT),
    );
    expect(byUrl.get("http://localhost:3000/blog")?.lastModified).toStrictEqual(
      new Date(BLOG_EDIT),
    );
  });

  it("leaves out a home page and blog index marked noindex, and keeps the rest", async () => {
    sanityFetchMetadata.mockResolvedValue(
      dataWith({
        homePage: { lastModified: HOME_EDIT, seoNoIndex: true },
        blogIndex: { lastModified: BLOG_EDIT, seoNoIndex: true },
      }),
    );

    const entries = await sitemap();
    const urls = entries.map((entry) => entry.url);

    expect(urls).toStrictEqual([
      "http://localhost:3000/about",
      "http://localhost:3000/blog/hello",
    ]);
  });

  it("still lists / and /blog, undated, when their documents do not exist yet", async () => {
    sanityFetchMetadata.mockResolvedValue(
      dataWith({ homePage: null, blogIndex: null }),
    );

    const entries = await sitemap();

    expect(entries.slice(0, 2)).toStrictEqual([
      expect.objectContaining({
        url: "http://localhost:3000",
        lastModified: undefined,
      }),
      expect.objectContaining({
        url: "http://localhost:3000/blog",
        lastModified: undefined,
      }),
    ]);
  });
});
