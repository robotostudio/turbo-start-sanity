import { afterEach, describe, expect, it, vi } from "vitest";

// The real module boots Sanity's browser stores on import; `defineDocuments`
// itself only hands its resolvers back.
// oxlint-disable-next-line roboto/no-module-mocking -- documents.ts imports `defineDocuments` from sanity/presentation directly; no seam to inject
vi.mock(import("sanity/presentation"), () => ({
  defineDocuments: <T>(resolvers: T) => resolvers,
}));

// `documents.ts` keeps which id + preview path Presentation opened on in
// module state, so each test loads it fresh against a stubbed Studio URL.
async function loadResolver(studioPath: string) {
  vi.resetModules();
  const location = { pathname: studioPath };
  vi.stubGlobal("location", location);
  const { mainDocuments } = await import("./documents");

  return {
    /** Move the Studio URL, as Presentation does when the panel follows. */
    selectDocument(path: string) {
      location.pathname = path;
    },
    resolve(route: string, path: string, params: Record<string, string> = {}) {
      const resolver = mainDocuments.find((r) => r.route === route);

      if (!resolver?.resolve) {
        throw new Error(`no resolver for ${route}`);
      }

      return resolver.resolve({
        origin: "http://localhost:3000",
        params,
        path,
      });
    },
  };
}

const PAGE_BY_SLUG = `_type == "page" && slug.current == $slug`;

describe("mainDocuments", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("leaves a page opened by id unresolved until the preview moves", async () => {
    const r = await loadResolver("/presentation/page/new-id");

    expect(r.resolve("/*pathSegments", "/draft-page")).toBeUndefined();
    expect(r.resolve("/*pathSegments", "/draft-page")).toBeUndefined();
    expect(r.resolve("/*pathSegments", "/about")).toStrictEqual({
      filter: PAGE_BY_SLUG,
      params: { slug: "/about" },
    });
    // Once the preview has moved, coming back resolves like any other path.
    expect(r.resolve("/*pathSegments", "/draft-page")).toStrictEqual({
      filter: PAGE_BY_SLUG,
      params: { slug: "/draft-page" },
    });
  });

  it("resolves when Presentation pins a different id on the same path", async () => {
    const r = await loadResolver("/presentation/page/new-id");
    r.resolve("/*pathSegments", "/draft-page");

    r.selectDocument("/presentation/page/other-id");

    expect(r.resolve("/*pathSegments", "/draft-page")).toStrictEqual({
      filter: PAGE_BY_SLUG,
      params: { slug: "/draft-page" },
    });
  });

  it.each(["/presentation", "/presentation/intent/edit/id=abc"])(
    "resolves at once when opened without a document id (%s)",
    async (studioPath) => {
      const r = await loadResolver(studioPath);

      expect(r.resolve("/", "/")).toStrictEqual({
        filter: `_type == "homePage" && _id == "homePage"`,
        params: undefined,
      });
    },
  );

  it.each([
    ["/*pathSegments", "/about/team/", {}, "/about/team"],
    ["/*pathSegments", "/about//", {}, "/about"],
    ["/blog/:slug", "/blog/hello", { slug: "hello" }, "/blog/hello"],
  ])("route %s at %s looks up slug %s", async (route, path, params, slug) => {
    const r = await loadResolver("/presentation");

    expect(r.resolve(route, path, params)?.params).toStrictEqual({ slug });
  });
});
