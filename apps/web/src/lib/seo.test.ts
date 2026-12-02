import { beforeEach, describe, expect, it, vi } from "vitest";

// oxlint-disable-next-line roboto/no-module-mocking, vitest/prefer-import-in-mock -- seo.ts reads @workspace/env/client directly; a one-key env fails the typed form
vi.mock("@workspace/env/client", () => ({
  env: { NEXT_PUBLIC_VERCEL_ENV: "development" },
}));

// oxlint-disable-next-line roboto/no-module-mocking, vitest/prefer-import-in-mock -- seo.ts imports its query directly; a plain string fails the typed defineQuery literal
vi.mock("@workspace/sanity/query", () => ({
  queryGlobalSeoSettings: "*[_id == 'settings'][0]",
}));

const sanityFetchMetadata = vi.fn<
  (options: { perspective: string }) => Promise<{
    data: { siteTitle?: string; siteDescription?: string } | null;
  }>
>();

// oxlint-disable-next-line roboto/no-module-mocking, vitest/prefer-import-in-mock -- seo.ts imports its fetchers directly; a stub of the generic sanityFetchMetadata fails the typed form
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

  it("falls back to the template name when Settings has no site title", async () => {
    sanityFetchMetadata.mockResolvedValue({ data: null });

    const metadata = await getNotFoundMetadata();

    expect(metadata.title).toBe("Page not found / Turbo Start Sanity");
  });
});
