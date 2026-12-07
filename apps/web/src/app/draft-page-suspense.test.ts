import { isValidElement, Suspense } from "react";
import { describe, expect, it, vi } from "vitest";

// The pages read draft mode, the live fetchers and their render graph
// straight from these modules, with no seam to inject. The test reads only
// the element each page returns, so the render graph is mocked away empty.

// oxlint-disable-next-line roboto/no-module-mocking, vitest/prefer-import-in-mock -- the pages import draftMode directly; an isEnabled-only stub fails the typed DraftMode
vi.mock("next/headers", () => ({
  draftMode: vi
    .fn<() => Promise<{ isEnabled: boolean }>>()
    .mockResolvedValue({ isEnabled: true }),
}));

// oxlint-disable-next-line roboto/no-module-mocking -- the pages import the live fetchers directly; no seam to inject
vi.mock(import("@workspace/sanity/live"), () => ({
  DRAFTS_WITHOUT_SESSION: false,
  getDynamicFetchOptions: vi.fn<() => never>(),
  sanityFetch: vi.fn<() => never>(),
  sanityFetchMetadata: vi.fn<() => never>(),
  sanityFetchStaticParams: vi.fn<() => never>(),
}));

// oxlint-disable-next-line roboto/no-module-mocking -- render graph only; the test never renders it
vi.mock(import("@workspace/sanity/query"), () => ({}));

// oxlint-disable-next-line roboto/no-module-mocking -- render graph only; the test never renders it
vi.mock(import("@/components/breadcrumbs"), () => ({}));

// oxlint-disable-next-line roboto/no-module-mocking -- render graph only; the test never renders it
vi.mock(import("@/components/page-builder-json-ld"), () => ({}));

// oxlint-disable-next-line roboto/no-module-mocking -- render graph only; the test never renders it
vi.mock(import("@/components/page-heading"), () => ({}));

// oxlint-disable-next-line roboto/no-module-mocking -- render graph only; the test never renders it
vi.mock(import("@/components/pagebuilder"), () => ({}));

// oxlint-disable-next-line roboto/no-module-mocking -- render graph only; the test never renders it
vi.mock(import("@/lib/seo"), () => ({}));

// oxlint-disable-next-line roboto/no-module-mocking, vitest/prefer-import-in-mock -- the slug page reads PLACEHOLDER_SLUG directly; a plain string fails the typed literal
vi.mock("@/utils", () => ({ PLACEHOLDER_SLUG: "placeholder" }));

// Draft mode disables `use cache`, so a Suspense boundary on the draft path
// always paints its fallback: Presentation flashes blank on every navigation.
describe("draft-mode page render", () => {
  it("home page does not wrap the draft path in Suspense", async () => {
    const { default: Page } = await import("./page");
    const element = await Page();

    expect(isValidElement(element)).toBe(true);
    expect(element.type).not.toBe(Suspense);
  });

  it("slug page does not wrap the draft path in Suspense", async () => {
    const { default: SlugPage } = await import("./[...slug]/page");

    const element = await SlugPage({
      params: Promise.resolve({ slug: ["careers"] }),
    });

    expect(isValidElement(element)).toBe(true);
    expect(element.type).not.toBe(Suspense);
  });
});
