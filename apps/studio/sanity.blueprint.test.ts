import { afterEach, describe, expect, it, vi } from "vitest";

const ENV = {
  SANITY_STUDIO_PROJECT_ID: "proj",
  SANITY_STUDIO_DATASET: "production",
  NEXT_PUBLIC_SITE_URL: "https://example.com",
  SANITY_REVALIDATE_SECRET: "test-secret",
};

async function loadBlueprint(overrides: Record<string, string> = {}) {
  vi.resetModules();
  for (const [key, value] of Object.entries({ ...ENV, ...overrides })) {
    vi.stubEnv(key, value);
  }
  // defineBlueprint returns a function that builds the manifest.
  return (await import("./sanity.blueprint")).default();
}

describe("sanity.blueprint", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("passes the revalidate env to the deployed invalidate-tags Function", async () => {
    const blueprint = await loadBlueprint();
    const fn = blueprint.resources?.find((r) => r?.name === "invalidate-tags");

    expect(fn).toMatchObject({
      env: {
        NEXT_PUBLIC_SITE_URL: ENV.NEXT_PUBLIC_SITE_URL,
        SANITY_REVALIDATE_SECRET: ENV.SANITY_REVALIDATE_SECRET,
      },
    });
  });

  it.each(["NEXT_PUBLIC_SITE_URL", "SANITY_REVALIDATE_SECRET"])(
    "refuses to build when %s is blank",
    async (name) => {
      await expect(loadBlueprint({ [name]: "" })).rejects.toThrow(name);
    }
  );

  it.each([
    "http://localhost:3000",
    "https://localhost:3000",
    "https://127.0.0.1",
    "http://example.com",
    "example.com",
  ])("refuses a site URL a deployed Function cannot reach: %s", async (url) => {
    await expect(loadBlueprint({ NEXT_PUBLIC_SITE_URL: url })).rejects.toThrow(
      "NEXT_PUBLIC_SITE_URL"
    );
  });

  it("only fires auto-redirect for pages and blog posts", async () => {
    const blueprint = await loadBlueprint();
    const fn = blueprint.resources?.find((r) => r?.name === "auto-redirect");

    expect(fn).toMatchObject({
      event: { filter: expect.stringContaining('_type in ["page", "blog"]') },
    });
  });
});
