import { beforeEach, describe, expect, it, vi } from "vitest";

// oxlint-disable-next-line vitest/prefer-import-in-mock -- json-ld-data.ts reaches @workspace/env/client through utils; a one-key env fails the typed form
vi.mock("@workspace/env/client", () => ({
  env: { NEXT_PUBLIC_VERCEL_ENV: "development" },
}));

const cacheLife = vi.fn<(profile: { revalidate: number }) => void>();

// oxlint-disable-next-line vitest/prefer-import-in-mock -- json-ld-data.ts imports cacheLife directly; a one-function stub fails the typed form
vi.mock("next/cache", () => ({ cacheLife }));

// oxlint-disable-next-line vitest/prefer-import-in-mock -- json-ld-data.ts imports its query directly; a plain string fails the typed defineQuery literal
vi.mock("@workspace/sanity/query", () => ({ querySettingsData: "settings" }));

const sanityFetch =
  vi.fn<() => Promise<{ data: { siteTitle: string } | null }>>();

// oxlint-disable-next-line vitest/prefer-import-in-mock -- json-ld-data.ts imports sanityFetch directly; a stub of the generic fetcher fails the typed form
vi.mock("@workspace/sanity/live", () => ({
  EMPTY_RESULT_REVALIDATE_SECONDS: 10,
  sanityFetch,
}));

const { getJsonLdSettings } = await import("./json-ld-data");

describe("getJsonLdSettings", () => {
  beforeEach(() => {
    cacheLife.mockReset();
    sanityFetch.mockReset();
  });

  it("keeps a failed fetch in the cache for seconds, not the default life", async () => {
    sanityFetch.mockRejectedValue(new Error("Sanity 503"));

    await expect(getJsonLdSettings()).resolves.toBeUndefined();
    expect(cacheLife).toHaveBeenCalledWith({ revalidate: 10 });
  });

  it("leaves a good fetch on the default life", async () => {
    sanityFetch.mockResolvedValue({ data: { siteTitle: "Acme" } });

    await expect(getJsonLdSettings()).resolves.toStrictEqual({
      siteTitle: "Acme",
    });
    expect(cacheLife).not.toHaveBeenCalled();
  });
});
