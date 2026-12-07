import { beforeEach, describe, expect, it, vi } from "vitest";

// The Markdown route answers redirects with the same rules Next applies to
// the HTML page: path-to-regexp sources, case-insensitive, trailing slash
// dropped, and only to this site.
// The route awaits it, so a plain result stands in for the resolved one.
const sanityFetch = vi.fn<(options: { query: string }) => { data: unknown }>();

// oxlint-disable-next-line roboto/no-module-mocking, vitest/prefer-import-in-mock -- the Sanity client reads @workspace/env/client directly; a four-key env fails the typed form
vi.mock("@workspace/env/client", () => ({
  env: {
    NEXT_PUBLIC_SANITY_PROJECT_ID: "proj123",
    NEXT_PUBLIC_SANITY_DATASET: "production",
    NEXT_PUBLIC_SANITY_API_VERSION: "2025-01-01",
    NEXT_PUBLIC_SANITY_STUDIO_URL: "http://localhost:3333",
  },
}));

// oxlint-disable-next-line roboto/no-module-mocking, vitest/prefer-import-in-mock -- the route's imports read @workspace/env/server directly; an empty env fails the typed form
vi.mock("@workspace/env/server", () => ({ env: {} }));

// oxlint-disable-next-line roboto/no-module-mocking, vitest/prefer-import-in-mock -- the route imports sanityFetch directly; a stub of the generic sanityFetch fails the typed form
vi.mock("@workspace/sanity/live", () => ({
  sanityFetch,
  getDynamicFetchOptions: () => ({ perspective: "published" }),
}));

const { GET } = await import("./route");

const REDIRECTS = [
  // Unbuildable: skipped, never a 503 for every other lookup.
  { source: "/broken", destination: "//", permanent: true },
  { source: "/broken(", destination: "/new", permanent: true },
  // Catastrophic backtracking if it ever ran against a path.
  { source: "/:x((?:a+)+)b", destination: "/new", permanent: true },
  {
    source: "/:a*/:b*/:c*/:d*/:e*/:f*/:g*/:h*/:i*/:j*/z",
    destination: "/new",
    permanent: true,
  },
  { source: "/tagged", destination: "/new?tag=%23sale", permanent: true },
  { source: "/old", destination: "/new", permanent: true },
  // First match wins, as in Next.
  { source: "/docs/first", destination: "/first", permanent: true },
  { source: "/docs/:slug", destination: "/guides/:slug", permanent: false },
  { source: "/away", destination: "//evil.com", permanent: true },
  { source: "/promo/:id", destination: "/new?ref=:id#top", permanent: true },
];

async function get(path: string) {
  return GET(
    new Request(
      `http://localhost:3000/api/markdown?path=${encodeURIComponent(path)}`,
    ),
  );
}

describe("redirects in the /api/markdown GET handler", () => {
  beforeEach(() => {
    sanityFetch.mockReset();
    sanityFetch.mockImplementation(({ query }) => ({
      data: query.includes('_type == "redirect"') ? REDIRECTS : null,
    }));
  });

  it.each([
    ["/old", 308, "http://localhost:3000/new.md"],
    ["/OLD/", 308, "http://localhost:3000/new.md"],
    ["/docs/setup", 307, "http://localhost:3000/guides/setup.md"],
    ["/promo/x1", 308, "http://localhost:3000/new.md?ref=x1#top"],
    ["/docs/first", 308, "http://localhost:3000/first.md"],
    // Next sends destination query values as they are.
    ["/promo/caf%C3%A9", 308, "http://localhost:3000/new.md?ref=caf%C3%A9#top"],
    ["/promo/a&z=1", 308, "http://localhost:3000/new.md?ref=a&z=1#top"],
    // A `#` in a query value stays encoded, as Next sends it.
    ["/tagged", 308, "http://localhost:3000/new.md?tag=%23sale"],
  ])("redirects %s", async (path, status, location) => {
    const res = await get(path);

    expect(res.status).toBe(status);
    expect(res.headers.get("location")).toBe(location);
  });

  // Short enough that a regressed guard fails in seconds instead of hanging
  // CI: the match runs synchronously, so Vitest's timeout can't stop it.
  it("never runs a backtracking source against the path", async () => {
    const started = Date.now();
    const res = await get(`/${"a".repeat(28)}c`);

    expect(res.status).toBe(404);
    expect(Date.now() - started).toBeLessThan(1000);
  });

  it("does not redirect off-site", async () => {
    const res = await get("/away");

    expect(res.status).toBe(404);
  });
});
