import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// next.config.ts reads redirects from Sanity once per build: a bad document
// or an unreachable API must cost that redirect (or all of them), never the
// build, and never send a visitor to another site.
const fetchRedirects = vi.fn();

vi.mock("@workspace/env/client", () => ({
  env: {
    NEXT_PUBLIC_SANITY_PROJECT_ID: "proj123",
    NEXT_PUBLIC_SANITY_DATASET: "production",
  },
}));
vi.mock("@workspace/env/server", () => ({ env: {} }));
vi.mock("@workspace/sanity/client", () => ({
  client: { fetch: fetchRedirects },
}));

// next.config.ts reads redirects once per process: load a fresh copy per test.
async function redirects() {
  vi.resetModules();
  const { default: nextConfig } = await import("../next.config");
  return (nextConfig.redirects as () => Promise<unknown[]>)();
}

describe("next.config redirects()", () => {
  beforeEach(() => {
    fetchRedirects.mockReset();
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("keeps a plain and a pattern redirect", async () => {
    fetchRedirects.mockResolvedValue([
      { source: "/old", destination: "/new", permanent: true },
      { source: "/docs/:slug", destination: "/guides/:slug", permanent: false },
      { source: "/Home_Page.html", destination: "/", permanent: true },
      { source: "/promo", destination: "/new?ref=promo#top", permanent: true },
    ]);
    expect(await redirects()).toEqual([
      { source: "/old", destination: "/new", permanent: true },
      { source: "/docs/:slug", destination: "/guides/:slug", permanent: false },
      { source: "/Home_Page.html", destination: "/", permanent: true },
      { source: "/promo", destination: "/new?ref=promo#top", permanent: true },
    ]);
  });

  it.each([
    "//evil.com/login",
    "/\\evil.com",
    "https://evil.com",
    "javascript:alert(1)",
    "//",
    "///",
    "/.//evil.com",
  ])("drops the off-site destination %s", async (destination) => {
    fetchRedirects.mockResolvedValue([
      { source: "/login", destination, permanent: true },
    ]);
    expect(await redirects()).toEqual([]);
  });

  it.each([
    ["/old(", "/new"],
    ["old", "/new"],
    ["/old", "/new/:missing"],
    ["/old", "/new#:missing"],
    ["/old/(.*)", "/new?x=:0"],
    ["/:x((?:a+)+)b", "/new"],
  ])(
    "drops %s -> %s, which would fail the build",
    async (source, destination) => {
      fetchRedirects.mockResolvedValue([
        { source, destination, permanent: true },
        { source: "/kept", destination: "/new", permanent: true },
      ]);
      expect(await redirects()).toEqual([
        { source: "/kept", destination: "/new", permanent: true },
      ]);
    }
  );

  it("returns [] and logs one error naming project, dataset and status when Sanity fails", async () => {
    vi.resetModules();
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    fetchRedirects.mockRejectedValue(
      Object.assign(new Error("Dataset not found"), { statusCode: 404 })
    );
    const { default: nextConfig } = await import("../next.config");
    const load = nextConfig.redirects as () => Promise<unknown[]>;
    expect(await load()).toEqual([]);
    expect(await load()).toEqual([]);
    expect(fetchRedirects).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalledTimes(1);
    const line = String(error.mock.calls[0]?.[0]);
    expect(line).toContain("proj123");
    expect(line).toContain("production");
    expect(line).toContain("404");
    expect(line).not.toContain("\n");
  });
});
