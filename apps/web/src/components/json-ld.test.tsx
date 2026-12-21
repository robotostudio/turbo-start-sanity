import type { QueryBlogSlugPageDataResult } from "@workspace/sanity/types";
import type { ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

// oxlint-disable-next-line vitest/prefer-import-in-mock -- json-ld.tsx reads @workspace/env/client through getBaseUrl; a one-key env fails the typed form
vi.mock("@workspace/env/client", () => ({
  env: { NEXT_PUBLIC_VERCEL_ENV: "development" },
}));

// oxlint-disable-next-line vitest/prefer-import-in-mock -- json-ld.tsx imports urlFor directly; the article here has no image to build
vi.mock("@workspace/sanity/client", () => ({ urlFor: vi.fn() }));

const getJsonLdSettings =
  vi.fn<() => Promise<{ siteTitle: string; logo: string | null } | undefined>>();

vi.mock(import("@/lib/json-ld-data"), () => ({ getJsonLdSettings }));

const { ArticleJsonLd } = await import("./json-ld");

const ARTICLE = {
  _id: "post",
  _type: "blog",
  _createdAt: "2026-11-01T10:00:00Z",
  _updatedAt: "2026-11-02T10:00:00Z",
  title: "Hello",
  slug: "/blog/hello",
} as NonNullable<QueryBlogSlugPageDataResult>;

/** The publisher the rendered JSON-LD script carries. */
async function publisherOf(article: QueryBlogSlugPageDataResult) {
  const script = (await ArticleJsonLd({ article })) as ReactElement<{
    data: { publisher: unknown };
  }>;

  return script.props.data.publisher;
}

describe("ArticleJsonLd", () => {
  beforeEach(() => {
    getJsonLdSettings.mockReset();
  });

  it("names the Settings site as publisher, with its logo", async () => {
    getJsonLdSettings.mockResolvedValue({
      siteTitle: "Acme",
      logo: "https://cdn.sanity.io/acme.png",
    });

    await expect(publisherOf(ARTICLE)).resolves.toStrictEqual({
      "@type": "Organization",
      name: "Acme",
      logo: { "@type": "ImageObject", url: "https://cdn.sanity.io/acme.png" },
    });
  });

  it("names the site's domain as publisher when Settings is empty", async () => {
    getJsonLdSettings.mockResolvedValue(undefined);

    await expect(publisherOf(ARTICLE)).resolves.toStrictEqual({
      "@type": "Organization",
      name: "localhost:3000",
      logo: undefined,
    });
  });
});
