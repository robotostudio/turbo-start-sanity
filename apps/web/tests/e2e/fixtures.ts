import { test as base } from "@playwright/test";
import { createClient } from "@sanity/client";
import { DEFAULT_SANITY_API_VERSION } from "@workspace/env/constants";

interface SlugPages {
  pages: string[];
  blogs: string[];
}

const projectId = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID;

const dataset = process.env.NEXT_PUBLIC_SANITY_DATASET;

if (!projectId || !dataset) {
  throw new Error(
    "Missing NEXT_PUBLIC_SANITY_PROJECT_ID or NEXT_PUBLIC_SANITY_DATASET",
  );
}

const sanityClient = createClient({
  projectId,
  dataset,
  apiVersion:
    process.env.NEXT_PUBLIC_SANITY_API_VERSION || DEFAULT_SANITY_API_VERSION,
  useCdn: true,
});

function sanitizeSlugs(slugs: string[]): string[] {
  const cleaned = slugs.flatMap((s) =>
    typeof s === "string" && s.length > 0
      ? [s.endsWith("/") ? s.slice(0, -1) : s]
      : [],
  );

  return [...new Set(cleaned)];
}

export const test = base.extend<{ slugPages: SlugPages }>({
  // Playwright reads the destructured names to work out fixture dependencies,
  // so an empty pattern is how a fixture declares it depends on nothing.
  // oxlint-disable-next-line eslint/no-empty-pattern -- Playwright requires a destructuring pattern as the first parameter
  slugPages: async ({}, provide) => {
    const result = await sanityClient.fetch<SlugPages>(`{
      "pages": *[_type == "page" && defined(slug.current)].slug.current,
      "blogs": *[_type == "blog" && defined(slug.current)].slug.current
    }`);

    await provide({
      pages: sanitizeSlugs(result.pages),
      blogs: sanitizeSlugs(result.blogs),
    });
  },
});

export { expect } from "@playwright/test";
