import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// next.config.ts reads redirects from Sanity once per build: a bad document
// or an unreachable API must cost that redirect (or all of them), never the
// build, and never send a visitor to another site.
const fetchRedirects = vi.fn();

vi.mock("@workspace/env/client", () => ({
  env: {
    NEXT_PUBLIC_SANITY_PROJECT_ID: "proj123",
    NEXT_PUBLIC_SANITY_DATASET: "production",
    NEXT_PUBLIC_SANITY_STUDIO_URL: "https://studio.example.com",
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

  it("keeps each redirect, with a .md twin ahead of it", async () => {
    fetchRedirects.mockResolvedValue([
      { source: "/old", destination: "/new", permanent: true },
      { source: "/docs/:slug", destination: "/guides/:slug", permanent: false },
      { source: "/Home_Page.html", destination: "/", permanent: true },
      { source: "/promo", destination: "/new?ref=promo#top", permanent: true },
    ]);
    expect(await redirects()).toEqual([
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
    const shipped = (await redirects()) as Parameters<typeof matchRedirect>[0];
    expect(matchRedirect(shipped, path)?.destination).toBe(destination);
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
    expect(await redirects()).toEqual([
      { source: "/kept.md", destination: "/new.md", permanent: true },
      { source: "/kept", destination: "/new", permanent: true },
    ]);
  });

  it("still sends the security headers alongside the redirects", async () => {
    vi.resetModules();
    const { default: nextConfig } = await import("../next.config");
    const headers = await (
      nextConfig.headers as () => Promise<{ headers: { key: string }[] }[]>
    )();
    expect(headers[0]?.headers.map((h) => h.key)).toContain(
      "Content-Security-Policy"
    );
  });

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
