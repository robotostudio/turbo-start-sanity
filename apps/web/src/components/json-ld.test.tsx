import type { QueryBlogSlugPageDataResult } from "@workspace/sanity/types";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

// oxlint-disable-next-line vitest/prefer-import-in-mock -- json-ld.tsx reads @workspace/env/client through getBaseUrl; a one-key env fails the typed form
vi.mock("@workspace/env/client", () => ({
  env: { NEXT_PUBLIC_VERCEL_ENV: "development" },
}));

// oxlint-disable-next-line vitest/prefer-import-in-mock -- json-ld.tsx imports urlFor directly; the article here has no image to build
vi.mock("@workspace/sanity/client", () => ({ urlFor: vi.fn<() => never>() }));

// oxlint-disable-next-line vitest/prefer-import-in-mock -- the Settings loader imports its query directly; a plain string fails the typed defineQuery literal
vi.mock("@workspace/sanity/query", () => ({ querySettingsData: "settings" }));

const sanityFetch =
  vi.fn<
    () => Promise<{ data: { siteTitle: string; logo: string | null } | null }>
  >();

// oxlint-disable-next-line vitest/prefer-import-in-mock -- the Settings loader imports sanityFetch directly; a stub of the generic fetcher fails the typed form
vi.mock("@workspace/sanity/live", () => ({ sanityFetch }));

const { ArticleJsonLd } = await import("./json-ld");

// SAFETY: the JSON-LD reads only these fields; the rest of a post is irrelevant here.
const ARTICLE = {
  _id: "post",
  _type: "blog",
  _createdAt: "2026-11-01T10:00:00Z",
  _updatedAt: "2026-11-02T10:00:00Z",
  title: "Hello",
  slug: "/blog/hello",
} as NonNullable<QueryBlogSlugPageDataResult>;

/** The article's rendered JSON-LD script. */
async function renderedJsonLd(): Promise<string> {
  const script = await ArticleJsonLd({ article: ARTICLE });

  return renderToStaticMarkup(script);
}

describe("the article JSON-LD", () => {
  beforeEach(() => {
    sanityFetch.mockReset();
  });

  it("names the Settings site as publisher, with its logo", async () => {
    sanityFetch.mockResolvedValue({
      data: { siteTitle: "Acme", logo: "https://cdn.sanity.io/acme.png" },
    });

    await expect(renderedJsonLd()).resolves.toContain(
      '"publisher":{"@type":"Organization","name":"Acme","logo":{"@type":"ImageObject","url":"https://cdn.sanity.io/acme.png"}}',
    );
  });

  it("names the site's domain as publisher when Settings is empty", async () => {
    sanityFetch.mockResolvedValue({ data: null });

    await expect(renderedJsonLd()).resolves.toContain(
      '"publisher":{"@type":"Organization","name":"localhost:3000"}',
    );
  });
});
