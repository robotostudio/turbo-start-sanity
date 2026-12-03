import { isValidElement, Suspense } from "react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({
  draftMode: async () => ({ isEnabled: true }),
}));
vi.mock("@workspace/sanity/live", () => ({
  DRAFTS_WITHOUT_SESSION: false,
  getDynamicFetchOptions: vi.fn(),
  sanityFetch: vi.fn(),
  sanityFetchMetadata: vi.fn(),
  sanityFetchStaticParams: vi.fn(),
}));
vi.mock("@workspace/sanity/query", () => ({}));
vi.mock("@/components/breadcrumbs", () => ({}));
vi.mock("@/components/page-builder-json-ld", () => ({}));
vi.mock("@/components/page-heading", () => ({}));
vi.mock("@/components/pagebuilder", () => ({}));
vi.mock("@/lib/seo", () => ({}));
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
