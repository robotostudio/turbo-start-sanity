import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

// oxlint-disable-next-line roboto/no-module-mocking, vitest/prefer-import-in-mock -- proxy.ts reads @workspace/env/client directly; an empty env fails the typed form
vi.mock("@workspace/env/client", () => ({ env: {} }));

// oxlint-disable-next-line roboto/no-module-mocking, vitest/prefer-import-in-mock -- proxy.ts imports its query directly; a plain string fails the typed defineQuery literal
vi.mock("@workspace/sanity/query", () => ({
  queryBlogListTotal: "count(*[_type == 'blog'])",
}));

const fetchTotal =
  vi.fn<(query: string, params: { category: string }) => Promise<number>>();

// oxlint-disable-next-line roboto/no-module-mocking, vitest/prefer-import-in-mock -- proxy.ts imports its client directly; a fetch-only client fails the typed form
vi.mock("@workspace/sanity/client", () => ({ client: { fetch: fetchTotal } }));

const { proxy } = await import("./proxy");

const REWRITE_HEADER = "x-middleware-rewrite";

const NOT_FOUND = /\/__not-found__$/u;

async function get(path: string, cookie?: string) {
  return proxy(
    new NextRequest(`http://localhost:3000${path}`, {
      headers: cookie ? { cookie } : undefined,
    }),
  );
}

describe("proxy: /blog?page=", () => {
  beforeEach(() => {
    fetchTotal.mockReset();
    // 20 posts at 9 per page: pages 1 to 3 exist.
    fetchTotal.mockResolvedValue(20);
  });

  it("rewrites a non-numeric page to not-found without fetching", async () => {
    const response = await get("/blog?page=abc");

    expect(response.headers.get(REWRITE_HEADER)).toMatch(NOT_FOUND);
    expect(fetchTotal).not.toHaveBeenCalled();
  });

  it.each([
    "/blog?page=2&page=2",
    "/blog?page=1&page=1",
    "/blog?page=2&category=a&category=b",
  ])(
    "rewrites repeated params (%s), which the page 404s on, without fetching",
    async (path) => {
      const response = await get(path);

      expect(response.headers.get(REWRITE_HEADER)).toMatch(NOT_FOUND);
      expect(fetchTotal).not.toHaveBeenCalled();
    },
  );

  it("rewrites a page past the last one to not-found", async () => {
    const response = await get("/blog?page=999&category=news");

    expect(response.headers.get(REWRITE_HEADER)).toMatch(NOT_FOUND);
    expect(fetchTotal.mock.calls[0]?.[1]).toStrictEqual({ category: "news" });
  });

  it("passes the last real page through", async () => {
    const response = await get("/blog?page=3");

    expect(response.headers.get(REWRITE_HEADER)).toBeNull();
  });

  it.each(["/blog", "/blog?page=1"])("never fetches for %s", async (path) => {
    const response = await get(path);

    expect(response.headers.get(REWRITE_HEADER)).toBeNull();
    expect(fetchTotal).not.toHaveBeenCalled();
  });

  it("leaves draft previews and failed counts to the page", async () => {
    const draft = await get("/blog?page=999", "__prerender_bypass=1");

    expect(draft.headers.get(REWRITE_HEADER)).toBeNull();
    expect(fetchTotal).not.toHaveBeenCalled();

    // Local dev renders drafts with no session, so it skips the count too.
    vi.stubEnv("NODE_ENV", "development");
    const dev = await get("/blog?page=999");
    vi.unstubAllEnvs();

    expect(dev.headers.get(REWRITE_HEADER)).toBeNull();
    expect(fetchTotal).not.toHaveBeenCalled();

    fetchTotal.mockRejectedValue(new Error("timeout"));
    const failed = await get("/blog?page=999");

    expect(failed.headers.get(REWRITE_HEADER)).toBeNull();
  });
});
