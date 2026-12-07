import type { QueryRedirectsResult } from "@workspace/sanity/types";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// next.config.ts reads redirects from Sanity once per build: a bad document
// or an unreachable API must cost that redirect (or all of them), never the
// build, and never send a visitor to another site.
const fetchRedirects =
  vi.fn<(query: string) => Promise<QueryRedirectsResult>>();

// Stand in for the logger's console calls: silence them and record them.
const warnLog = vi.fn<typeof console.warn>();

const errorLog = vi.fn<typeof console.error>();

// oxlint-disable-next-line roboto/no-module-mocking, vitest/prefer-import-in-mock -- next.config.ts reads @workspace/env/client directly; a three-key env fails the typed form
vi.mock("@workspace/env/client", () => ({
  env: {
    NEXT_PUBLIC_SANITY_PROJECT_ID: "proj123",
    NEXT_PUBLIC_SANITY_DATASET: "production",
    NEXT_PUBLIC_SANITY_STUDIO_URL: "https://studio.example.com",
  },
}));

// oxlint-disable-next-line roboto/no-module-mocking, vitest/prefer-import-in-mock -- next.config.ts imports @workspace/env/server directly; an empty env fails the typed form
vi.mock("@workspace/env/server", () => ({ env: {} }));

// oxlint-disable-next-line roboto/no-module-mocking, vitest/prefer-import-in-mock -- next.config.ts imports the Sanity client directly; a fetch-only client fails the typed SanityClient
vi.mock("@workspace/sanity/client", () => ({
  client: { fetch: fetchRedirects },
}));

// next.config.ts reads redirects once per process: load a fresh copy per test.
async function freshConfig() {
  vi.resetModules();
  const { default: nextConfig } = await import("../next.config");

  return nextConfig;
}

/** The config's `redirects()`, which every call below needs to exist. */
async function freshRedirectsLoader() {
  const { redirects: load } = await freshConfig();

  if (!load) {
    throw new Error("next.config has no redirects()");
  }

  return load;
}

async function redirects() {
  const load = await freshRedirectsLoader();

  return load();
}

describe("next.config redirects()", () => {
  beforeEach(() => {
    fetchRedirects.mockReset();
    warnLog.mockReset();
    errorLog.mockReset();
    vi.spyOn(console, "warn").mockImplementation(warnLog);
    vi.spyOn(console, "error").mockImplementation(errorLog);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("keeps each redirect, with a .md twin ahead of it", async () => {
    fetchRedirects.mockResolvedValue([
      { source: "/old", destination: "/new", permanent: true },
      { source: "/docs/:slug", destination: "/guides/:slug", permanent: false },
      { source: "/Home_Page.html", destination: "/", permanent: true },
      { source: "/promo", destination: "/new?ref=promo#top", permanent: true },
    ]);

    await expect(redirects()).resolves.toStrictEqual([
      { source: "/old.md", destination: "/new.md", permanent: true },
      { source: "/old", destination: "/new", permanent: true },
      {
        source: "/docs/:slug.md",
        destination: "/guides/:slug.md",
        permanent: false,
      },
      { source: "/docs/:slug", destination: "/guides/:slug", permanent: false },
      {
        source: "/Home_Page.html.md",
        destination: "/index.md",
        permanent: true,
      },
      { source: "/Home_Page.html", destination: "/", permanent: true },
      {
        source: "/promo.md",
        destination: "/new.md?ref=promo#top",
        permanent: true,
      },
      { source: "/promo", destination: "/new?ref=promo#top", permanent: true },
    ]);
  });

  // Next runs these before the proxy hands `.md` to the Markdown route, and
  // `:slug` alone would swallow `setup.md`. matchRedirect is Next's matcher,
  // first match wins, so it stands in for Next here.
  it.each([
    ["/docs/setup.md", "/guides/setup.md"],
    ["/promo/x1.md", "/new.md?ref=x1#top"],
    ["/promo/x1", "/new?ref=x1#top"],
  ])("sends %s to %s, as Next will", async (path, destination) => {
    fetchRedirects.mockResolvedValue([
      { source: "/docs/:slug", destination: "/guides/:slug", permanent: false },
      {
        source: "/promo/:id",
        destination: "/new?ref=:id#top",
        permanent: true,
      },
    ]);
    const { matchRedirect } = await import("@/lib/redirects");
    // SAFETY: next.config ships only safeRedirects' output, each with `permanent`.
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- next.config ships only safeRedirects' output, which always sets `permanent`, never `statusCode`
    const shipped = (await redirects()) as Parameters<typeof matchRedirect>[0];

    expect(matchRedirect(shipped, path)?.destination).toBe(destination);
  });

  it.each([
    "//evil.com/login",
    String.raw`/\evil.com`,
    "https://evil.com",
    // oxlint-disable-next-line eslint/no-script-url -- the unsafe destination under test
    "javascript:alert(1)",
    "//",
    "///",
    "/.//evil.com",
  ])("drops the off-site destination %s", async (destination) => {
    fetchRedirects.mockResolvedValue([
      { source: "/login", destination, permanent: true },
    ]);

    await expect(redirects()).resolves.toStrictEqual([]);
  });

  it.each([
    ["/old(", "/new"],
    ["old", "/new"],
    ["/old", "/new/:missing"],
    ["/old", "/new#:missing"],
    ["/old/(.*)", "/new?x=:0"],
    ["/:x((?:a+)+)b", "/new"],
    ["/:p1*/:p2*/:p3*/z", "/new"],
    ["/old/:id+", "/new"],
    ["/old/:id?", "/new"],
    ["/go/:x*", "/:x*/evil.com/login"],
    ["/:a/:b", "/x/:a*:b"],
    ["/:a:b", "/new"],
  ])("drops %s -> %s (unbuildable or unsafe)", async (source, destination) => {
    fetchRedirects.mockResolvedValue([
      { source, destination, permanent: true },
      { source: "/kept", destination: "/new", permanent: true },
    ]);

    await expect(redirects()).resolves.toStrictEqual([
      { source: "/kept.md", destination: "/new.md", permanent: true },
      { source: "/kept", destination: "/new", permanent: true },
    ]);
  });

  it("still sends the security headers alongside the redirects", async () => {
    const nextConfig = await freshConfig();
    const headers = await nextConfig.headers?.();

    expect(headers?.[0]?.headers.map((h) => h.key)).toContain(
      "Content-Security-Policy",
    );
  });

  it("returns [] and asks Sanity only once when Sanity fails", async () => {
    fetchRedirects.mockRejectedValue(
      Object.assign(new Error("Dataset not found"), { statusCode: 404 }),
    );
    const load = await freshRedirectsLoader();

    await expect(load()).resolves.toStrictEqual([]);
    await expect(load()).resolves.toStrictEqual([]);
    expect(fetchRedirects).toHaveBeenCalledOnce();
  });

  it("logs one error naming project, dataset and status when Sanity fails", async () => {
    fetchRedirects.mockRejectedValue(
      Object.assign(new Error("Dataset not found"), { statusCode: 404 }),
    );
    const load = await freshRedirectsLoader();

    await load();

    expect(errorLog).toHaveBeenCalledOnce();

    const line = String(errorLog.mock.calls[0]?.[0]);

    expect(line).toContain("proj123");
    expect(line).toContain("production");
    expect(line).toContain("404");
    expect(line).not.toContain("\n");
  });
});
