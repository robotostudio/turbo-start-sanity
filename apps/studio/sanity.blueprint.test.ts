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
  argv = DEPLOY,
) {
  vi.resetModules();

  for (const [key, value] of Object.entries({ ...ENV, ...overrides })) {
    vi.stubEnv(key, value);
  }

  process.argv = argv;

  // defineBlueprint returns a function that builds the manifest.
  const { default: blueprint } = await import("./sanity.blueprint");

  return blueprint();
}

function invalidateTags(blueprint: Awaited<ReturnType<typeof loadBlueprint>>) {
  return blueprint.resources?.find((r) => r.name === "invalidate-tags");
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
      loadBlueprint({ SANITY_REVALIDATE_SECRET: "" }),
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

  it.each([
    ["blueprints deploy", DEPLOY],
    ["functions test", FUNCTIONS_TEST],
  ])(
    "refuses to build with NEXT_PUBLIC_SITE_URL blank on %s",
    async (_command, argv) => {
      await expect(
        loadBlueprint({ NEXT_PUBLIC_SITE_URL: "" }, argv),
      ).rejects.toThrow("NEXT_PUBLIC_SITE_URL");
    },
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
        loadBlueprint({ NEXT_PUBLIC_SITE_URL: url }),
      ).rejects.toThrow("NEXT_PUBLIC_SITE_URL");
    },
  );

  it.each([
    ["the colon form of deploy", ["node", "sanity", "blueprints:deploy"]],
    ["blueprints plan", ["node", "sanity", "blueprints", "plan"]],
    [
      "a deploy to a stack named test",
      ["node", "sanity", "blueprints", "deploy", "--stack", "test"],
    ],
  ])("refuses a localhost site URL on %s", async (_command, argv) => {
    await expect(
      loadBlueprint({ NEXT_PUBLIC_SITE_URL: "http://localhost:3000" }, argv),
    ).rejects.toThrow("NEXT_PUBLIC_SITE_URL");
  });

  it.each(["https://example.com/en", "https://example.com/app/"])(
    "refuses a site URL with a path, since the web app has no basePath: %s",
    async (url) => {
      await expect(
        loadBlueprint({ NEXT_PUBLIC_SITE_URL: url }),
      ).rejects.toThrow("NEXT_PUBLIC_SITE_URL");
    },
  );

  it("refuses a URL without an http scheme on functions test", async () => {
    await expect(
      loadBlueprint({ NEXT_PUBLIC_SITE_URL: "localhost:3000" }, FUNCTIONS_TEST),
    ).rejects.toThrow("NEXT_PUBLIC_SITE_URL");
  });

  it("accepts a localhost site URL outside deploy, for functions test and dev", async () => {
    const blueprint = await loadBlueprint(
      { NEXT_PUBLIC_SITE_URL: "http://localhost:3000" },
      FUNCTIONS_TEST,
    );

    expect(invalidateTags(blueprint)).toMatchObject({
      env: { NEXT_PUBLIC_SITE_URL: "http://localhost:3000" },
    });
  });

  it("only fires auto-redirect for pages and blog posts", async () => {
    const blueprint = await loadBlueprint();
    const fn = blueprint.resources?.find((r) => r.name === "auto-redirect");

    expect(fn).toMatchObject({
      event: {
        filter: '_type in ["page", "blog"] && delta::changedAny(slug.current)',
      },
    });
  });
});
