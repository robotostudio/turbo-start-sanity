import type { cookies, draftMode } from "next/headers";
import { beforeEach, describe, expect, it, vi } from "vitest";

const cacheTag = vi.fn<(...tags: string[]) => void>();

const cacheLife = vi.fn<(profile: string | { revalidate?: number }) => void>();

const liveFetch =
  vi.fn<
    (options: {
      query: string;
    }) => Promise<{ data: { title: string } | null; tags: string[] }>
  >();

// oxlint-disable-next-line roboto/no-module-mocking -- live.ts imports next/cache directly; no seam to inject
vi.mock(import("next/cache"), () => ({ cacheTag, cacheLife }));

// oxlint-disable-next-line roboto/no-module-mocking -- live.ts imports next/headers directly; no seam to inject
vi.mock(import("next/headers"), () => ({
  cookies: vi.fn<typeof cookies>(),
  draftMode: vi.fn<typeof draftMode>(),
}));

// oxlint-disable-next-line roboto/no-module-mocking, vitest/prefer-import-in-mock -- live.ts calls defineLive at import, with no seam to inject; a stub of its generic sanityFetch fails the typed form
vi.mock("next-sanity/live", () => ({
  defineLive: () => ({ sanityFetch: liveFetch, SanityLive: () => null }),
  resolvePerspectiveFromCookies: vi.fn<() => Promise<string>>(),
}));

// oxlint-disable-next-line roboto/no-module-mocking, vitest/prefer-import-in-mock -- live.ts reads the token from @workspace/env/server directly; a one-key env fails the typed form
vi.mock("@workspace/env/server", () => ({
  env: { SANITY_API_READ_TOKEN: "placeholder" },
}));

// Resolves to the same file `live.ts` imports as `./client`.
// oxlint-disable-next-line roboto/no-module-mocking, vitest/prefer-import-in-mock -- live.ts imports its client directly; an empty client fails the typed form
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

    const failure = fetchQuery();

    await expect(failure).rejects.toBeInstanceOf(Error);
    await expect(failure).rejects.toThrow("sanityFetch");
    await expect(failure).rejects.toThrow('"use cache"');
    // The same error, not a copy: toHaveProperty only checks deep equality.
    await expect(failure).rejects.toSatisfy(
      (error: Error) => error.cause === nextError,
    );
    expect(liveFetch).not.toHaveBeenCalled();
  });

  it("returns the data and tags the cache entry inside a scope", async () => {
    liveFetch.mockResolvedValue({ data: { title: "Home" }, tags: ["s1:a"] });

    const result = await fetchQuery();

    expect(result.data).toStrictEqual({ title: "Home" });
    expect(cacheTag).toHaveBeenCalledWith("s1:a");
  });

  it("shortens the cache life of an empty result inside a scope", async () => {
    liveFetch.mockResolvedValue({ data: null, tags: [] });

    const result = await fetchQuery();

    expect(result.data).toBeNull();
    expect(cacheLife).toHaveBeenCalledWith({ revalidate: 10 });
  });
});
