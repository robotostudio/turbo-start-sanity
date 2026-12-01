import { beforeEach, describe, expect, it, vi } from "vitest";

const cacheTag = vi.fn();
const cacheLife = vi.fn();
const liveFetch = vi.fn();
const warn = vi.fn();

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

vi.mock("@workspace/logger", () => ({
  Logger: class {
    warn(...args: unknown[]) {
      warn(...args);
    }
  },
}));

const { sanityFetch } = await import("@workspace/sanity/live");

const fetchQuery = (query: string) =>
  sanityFetch({ query, perspective: "published", stega: false });

const outsideCacheScope = () => {
  throw new Error("can only be called inside a 'use cache' function");
};

// The warn-once set is module-level, so each test uses its own query string.
describe("sanityFetch outside a 'use cache' scope", () => {
  beforeEach(() => {
    cacheTag.mockReset();
    cacheLife.mockReset();
    liveFetch.mockReset();
    warn.mockReset();
  });

  it("still resolves with the data and warns when cacheTag throws", async () => {
    cacheTag.mockImplementation(outsideCacheScope);
    liveFetch.mockResolvedValue({ data: { title: "Home" }, tags: ["s1:a"] });

    const result = await fetchQuery("*[_id == 'tag-throws'][0]");

    expect(result.data).toEqual({ title: "Home" });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]?.[0]).toContain("sanityFetch");
  });

  it("still resolves and warns when cacheLife throws on a null result", async () => {
    cacheLife.mockImplementation(outsideCacheScope);
    liveFetch.mockResolvedValue({ data: null, tags: [] });

    const result = await fetchQuery("*[_id == 'life-throws'][0]");

    expect(result.data).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]?.[0]).toContain("sanityFetch");
  });

  it("tags the cache entry and stays quiet inside a scope", async () => {
    liveFetch.mockResolvedValue({ data: { title: "Home" }, tags: ["s1:a"] });

    await fetchQuery("*[_id == 'in-scope'][0]");

    expect(cacheTag).toHaveBeenCalledWith("s1:a");
    expect(warn).not.toHaveBeenCalled();
  });

  it("warns once for the same query across two calls", async () => {
    cacheTag.mockImplementation(outsideCacheScope);
    liveFetch.mockResolvedValue({ data: { title: "Home" }, tags: ["s1:a"] });

    await fetchQuery("*[_id == 'warn-once'][0]");
    await fetchQuery("*[_id == 'warn-once'][0]");

    expect(warn).toHaveBeenCalledTimes(1);
  });
});
