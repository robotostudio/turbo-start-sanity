import { afterEach, describe, expect, it, vi } from "vitest";

const ENV = {
  SANITY_STUDIO_PROJECT_ID: "proj",
  SANITY_STUDIO_DATASET: "production",
  NEXT_PUBLIC_SITE_URL: "https://example.com",
};

const DEPLOY = ["node", "sanity", "blueprints", "deploy"];
const FUNCTIONS_TEST = ["node", "sanity", "functions", "test", "auto-redirect"];

const realArgv = process.argv;

async function loadBlueprint(
  overrides: Record<string, string> = {},
  argv = DEPLOY
) {
  vi.resetModules();
  for (const [key, value] of Object.entries({ ...ENV, ...overrides })) {
    vi.stubEnv(key, value);
  }
  process.argv = argv;
  // defineBlueprint returns a function that builds the manifest.
  return (await import("./sanity.blueprint")).default();
}

function invalidateTags(blueprint: Awaited<ReturnType<typeof loadBlueprint>>) {
  return blueprint.resources?.find((r) => r?.name === "invalidate-tags");
}

describe("sanity.blueprint", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    process.argv = realArgv;
  });

  it("passes only the site URL to invalidate-tags, never the secret", async () => {
    const blueprint = await loadBlueprint({
      SANITY_REVALIDATE_SECRET: "test-secret",
    });

    expect(invalidateTags(blueprint)).toMatchObject({
      env: { NEXT_PUBLIC_SITE_URL: "https://example.com" },
    });
    expect(JSON.stringify(blueprint)).not.toContain("test-secret");
  });

  it("builds without SANITY_REVALIDATE_SECRET set", async () => {
    await expect(
      loadBlueprint({ SANITY_REVALIDATE_SECRET: "" })
    ).resolves.toBeDefined();
  });

  it("strips a trailing slash so the Function never calls //api", async () => {
    const blueprint = await loadBlueprint({
      NEXT_PUBLIC_SITE_URL: "https://example.com/",
    });

    expect(invalidateTags(blueprint)).toMatchObject({
      env: { NEXT_PUBLIC_SITE_URL: "https://example.com" },
    });
  });

  it.each([DEPLOY, FUNCTIONS_TEST])(
    "refuses to build with NEXT_PUBLIC_SITE_URL blank (%j)",
    async (...argv) => {
      await expect(
        loadBlueprint({ NEXT_PUBLIC_SITE_URL: "" }, argv)
      ).rejects.toThrow("NEXT_PUBLIC_SITE_URL");
    }
  );

  it.each([
    "http://localhost:3000",
    "https://localhost:3000",
    "https://127.0.0.1",
    "http://example.com",
    "example.com",
  ])(
    "refuses to deploy a site URL a deployed Function cannot reach: %s",
    async (url) => {
      await expect(
        loadBlueprint({ NEXT_PUBLIC_SITE_URL: url })
      ).rejects.toThrow("NEXT_PUBLIC_SITE_URL");
    }
  );

  it("accepts a localhost site URL outside deploy, for functions test and dev", async () => {
    const blueprint = await loadBlueprint(
      { NEXT_PUBLIC_SITE_URL: "http://localhost:3000" },
      FUNCTIONS_TEST
    );

    expect(invalidateTags(blueprint)).toMatchObject({
      env: { NEXT_PUBLIC_SITE_URL: "http://localhost:3000" },
    });
  });

  it("only fires auto-redirect for pages and blog posts", async () => {
    const blueprint = await loadBlueprint();
    const fn = blueprint.resources?.find((r) => r?.name === "auto-redirect");

    expect(fn).toMatchObject({
      event: { filter: expect.stringContaining('_type in ["page", "blog"]') },
    });
  });
});
