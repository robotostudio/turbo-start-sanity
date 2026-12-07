import { beforeEach, describe, expect, it, vi } from "vitest";

// The Markdown route answers redirects with the same rules Next applies to
// the HTML page: path-to-regexp sources, case-insensitive, trailing slash
// dropped, and only to this site.
const sanityFetch = vi.fn();

vi.mock("@workspace/env/client", () => ({
  env: {
    NEXT_PUBLIC_SANITY_PROJECT_ID: "proj123",
    NEXT_PUBLIC_SANITY_DATASET: "production",
    NEXT_PUBLIC_SANITY_API_VERSION: "2025-01-01",
    NEXT_PUBLIC_SANITY_STUDIO_URL: "http://localhost:3333",
  },
}));
vi.mock("@workspace/env/server", () => ({ env: {} }));
vi.mock("@workspace/sanity/live", () => ({
  sanityFetch,
  getDynamicFetchOptions: async () => ({ perspective: "published" }),
}));

const { GET } = await import("./route");

const REDIRECTS = [
  // Unbuildable: skipped, never a 503 for every other lookup.
  { source: "/broken", destination: "//", permanent: true },
  { source: "/broken(", destination: "/new", permanent: true },
  { source: "/old", destination: "/new", permanent: true },
  { source: "/docs/:slug", destination: "/guides/:slug", permanent: false },
  { source: "/away", destination: "//evil.com", permanent: true },
  { source: "/promo/:id", destination: "/new?ref=:id#top", permanent: true },
];

function get(path: string) {
  return GET(
    new Request(
      `http://localhost:3000/api/markdown?path=${encodeURIComponent(path)}`
    )
  );
}

describe("GET /api/markdown redirects", () => {
  beforeEach(() => {
    sanityFetch.mockReset();
    sanityFetch.mockImplementation(({ query }: { query: string }) =>
      Promise.resolve({
        data: query.includes('_type == "redirect"') ? REDIRECTS : null,
      })
    );
  });

  it.each([
    ["/old", 308, "http://localhost:3000/new.md"],
    ["/OLD/", 308, "http://localhost:3000/new.md"],
    ["/docs/setup", 307, "http://localhost:3000/guides/setup.md"],
    ["/promo/x1", 308, "http://localhost:3000/new.md?ref=x1#top"],
    ["/promo/a&z=1", 308, "http://localhost:3000/new.md?ref=a%26z%3D1#top"],
  ])("redirects %s", async (path, status, location) => {
    const res = await get(path);
    expect(res.status).toBe(status);
    expect(res.headers.get("location")).toBe(location);
  });

  it("does not redirect off-site", async () => {
    const res = await get("/away");
    expect(res.status).toBe(404);
  });
});
