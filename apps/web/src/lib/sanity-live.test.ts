import { beforeEach, describe, expect, it, vi } from "vitest";

const cacheTag = vi.fn();

const cacheLife = vi.fn();

const liveFetch = vi.fn();

vi.mock("next/cache", () => ({
  cacheTag: (...args: unknown[]) => cacheTag(...args),
  cacheLife: (...args: unknown[]) => cacheLife(...args),
}));

vi.mock("next/headers", () => ({
  cookies: vi.fn(),
  draftMode: vi.fn(),
}));

vi.mock("next-sanity/live", () => ({
  defineLive: () => ({
    sanityFetch: (...args: unknown[]) => liveFetch(...args),
    SanityLive: () => null,
  }),
  resolvePerspectiveFromCookies: vi.fn(),
}));

vi.mock("@workspace/env/server", () => ({
  env: { SANITY_API_READ_TOKEN: "placeholder" },
}));

// Resolves to the same file `live.ts` imports as `./client`.
vi.mock("@workspace/sanity/client", () => ({ client: {} }));

const { sanityFetch } = await import("@workspace/sanity/live");

const fetchQuery = async () =>
  sanityFetch({ query: "*[0]", perspective: "published", stega: false });

describe("sanityFetch", () => {
  beforeEach(() => {
    cacheTag.mockReset();
    cacheLife.mockReset();
    liveFetch.mockReset();
  });

  it("throws a clear error, before fetching, outside a cache scope", async () => {
    const nextError = new Error("`cacheTag()` outside 'use cache'");
    cacheTag.mockImplementation(() => {
      throw nextError;
    });

    const error = await fetchQuery().catch((error_: unknown) => error_);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("sanityFetch");
    expect((error as Error).message).toContain('"use cache"');
    expect((error as Error).cause).toBe(nextError);
    expect(liveFetch).not.toHaveBeenCalled();
  });

  it("returns the data and tags the cache entry inside a scope", async () => {
    liveFetch.mockResolvedValue({ data: { title: "Home" }, tags: ["s1:a"] });

    const result = await fetchQuery();

    expect(result.data).toEqual({ title: "Home" });
    expect(cacheTag).toHaveBeenCalledWith("s1:a");
  });

  it("shortens the cache life of an empty result inside a scope", async () => {
    liveFetch.mockResolvedValue({ data: null, tags: [] });

    const result = await fetchQuery();

    expect(result.data).toBeNull();
    expect(cacheLife).toHaveBeenCalledWith({ revalidate: 10 });
  });
});
