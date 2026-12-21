import { beforeEach, describe, expect, it, vi } from "vitest";

// oxlint-disable-next-line vitest/prefer-import-in-mock -- seo.ts reads @workspace/env/client directly; a one-key env fails the typed form
vi.mock("@workspace/env/client", () => ({
  env: { NEXT_PUBLIC_VERCEL_ENV: "development" },
}));

// oxlint-disable-next-line vitest/prefer-import-in-mock -- seo.ts imports its query directly; a plain string fails the typed defineQuery literal
vi.mock("@workspace/sanity/query", () => ({
  queryGlobalSeoSettings: "*[_id == 'settings'][0]",
}));

const sanityFetchMetadata = vi.fn<
  (options: { perspective: string }) => Promise<{
    data: {
      siteTitle?: string;
      siteDescription?: string;
      socialLinks?: { twitter?: string };
    } | null;
  }>
>();

// oxlint-disable-next-line vitest/prefer-import-in-mock -- seo.ts imports its fetchers directly; a stub of the generic sanityFetchMetadata fails the typed form
vi.mock("@workspace/sanity/live", () => ({
  getDynamicFetchOptions: vi
    .fn<() => Promise<{ perspective: string; stega: boolean }>>()
    .mockResolvedValue({ perspective: "drafts", stega: false }),
  sanityFetchMetadata,
}));

const { getNotFoundMetadata, seoFromDocument } = await import("./seo");

describe("seoFromDocument", () => {
  beforeEach(() => {
    sanityFetchMetadata.mockResolvedValue({
      data: { siteTitle: "Turbo Start Sanity" },
    });
  });

  it("titles a missing document as not found and keeps it out of the index", async () => {
    const metadata = await seoFromDocument(null, {
      slug: "/this-page-does-not-exist-xyz",
    });

    expect(metadata.title).toBe("Page not found / Turbo Start Sanity");
    expect(metadata.robots).toBe("noindex, nofollow");
    expect(metadata.openGraph?.title).toBe("Page not found");
  });

  it("titles an existing document from its own fields", async () => {
    const metadata = await seoFromDocument(
      { title: "About", seoNoIndex: false },
      { slug: "/about" },
    );

    expect(metadata.title).toBe("About / Turbo Start Sanity");
    expect(metadata.robots).toBe("index, follow");
    expect(metadata.alternates?.canonical).toBe("http://localhost:3000/about");
  });

  it("keeps a homepage with no document titled by the site and indexable", async () => {
    const metadata = await seoFromDocument({}, { slug: "/" });

    expect(metadata.title).toBe("Turbo Start Sanity");
    expect(metadata.robots).toBe("index, follow");
  });
});

describe("getNotFoundMetadata", () => {
  beforeEach(() => {
    sanityFetchMetadata.mockReset();
  });

  it("suffixes the not-found title with the site title from published Settings", async () => {
    sanityFetchMetadata.mockResolvedValue({
      data: { siteTitle: "Acme", siteDescription: "Acme builds rockets" },
    });

    const metadata = await getNotFoundMetadata();

    expect(metadata.title).toBe("Page not found / Acme");
    expect(metadata.description).toBe("Acme builds rockets");
    expect(sanityFetchMetadata).toHaveBeenCalledWith(
      expect.objectContaining({ perspective: "published" }),
    );
  });

  it("falls back to the site's own domain when Settings has no site title", async () => {
    sanityFetchMetadata.mockResolvedValue({ data: null });

    const metadata = await getNotFoundMetadata();

    expect(metadata.title).toBe("Page not found / localhost:3000");
    expect(metadata.description).toBe("localhost:3000");
  });
});

describe("the tags a cloned site emits", () => {
  beforeEach(() => {
    sanityFetchMetadata.mockReset();
  });

  it("names no creator and lists no keywords when Settings has no X link", async () => {
    sanityFetchMetadata.mockResolvedValue({ data: { siteTitle: "Acme" } });

    const metadata = await seoFromDocument(
      { title: "About" },
      { slug: "/about" },
    );

    expect(metadata.twitter).not.toHaveProperty("creator");
    expect(metadata.keywords).toBeUndefined();
  });

  it("names the Settings X account as creator", async () => {
    sanityFetchMetadata.mockResolvedValue({
      data: {
        siteTitle: "Acme",
        socialLinks: { twitter: "https://x.com/acmerockets" },
      },
    });

    const metadata = await seoFromDocument(
      { title: "About" },
      { slug: "/about" },
    );

    expect(metadata.twitter).toHaveProperty("creator", "@acmerockets");
  });

  it("gives the Open Graph locale en_GB and no country", async () => {
    sanityFetchMetadata.mockResolvedValue({ data: { siteTitle: "Acme" } });

    const metadata = await seoFromDocument(
      { title: "About" },
      { slug: "/about" },
    );

    expect(metadata.openGraph).toHaveProperty("locale", "en_GB");
    expect(metadata.openGraph).not.toHaveProperty("countryName");
  });

  it("names the site by its domain when the Settings title is only whitespace", async () => {
    sanityFetchMetadata.mockResolvedValue({ data: { siteTitle: " \n " } });

    const metadata = await seoFromDocument(
      { title: "About" },
      { slug: "/about" },
    );

    expect(metadata.title).toBe("About / localhost:3000");
  });

  it("names the site by its domain when Settings is empty", async () => {
    sanityFetchMetadata.mockResolvedValue({ data: null });

    const metadata = await seoFromDocument(
      { title: "About" },
      { slug: "/about" },
    );

    expect(metadata.title).toBe("About / localhost:3000");
    expect(metadata.openGraph?.siteName).toBe("localhost:3000");
  });
});
