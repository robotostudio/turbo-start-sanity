import roboto from "@robotostudio/oxc-config/oxlint";
import { defineConfig } from "oxlint";

/** The config's test files: the first of its overrides. */
const tests = roboto.overrides[0].files;

export default defineConfig({
  extends: [roboto],
  options: { typeAware: true, reportUnusedDisableDirectives: "error" },
  // A repo override needs a written reason in its PR.
  ignorePatterns: [
    // oxlint reads ignorePatterns from this file only, not from `extends`.
    ...roboto.ignorePatterns,
    // Written by `sanity typegen generate` (`bun run type`): a fix here is
    // lost on the next run.
    "packages/sanity/src/sanity.types.ts",
  ],
  overrides: [
    {
      // @robotostudio/oxc-config 0.1.0 turns its `vitest/*` rules off at the
      // top level, but loads the vitest plugin only for test files, so those
      // offs never reach them. Apply them where the plugin runs.
      files: tests,
      plugins: ["vitest"],
      rules: Object.fromEntries(
        Object.entries(roboto.rules).filter(([rule]) =>
          rule.startsWith("vitest/"),
        ),
      ),
    },
    {
      // Sanity's own config files: the Sanity CLI reads their default export,
      // and they read the env, like the `*.config.*` files the config allows.
      files: ["apps/studio/sanity.cli.ts", "apps/studio/sanity.blueprint.ts"],
      rules: {
        "import/no-default-export": "off",
        "node/no-process-env": "off",
      },
    },
    {
      // `sanity migration run` reads a migration's default export.
      files: ["apps/studio/migrations/**"],
      rules: { "import/no-default-export": "off" },
    },
    {
      // The Studio's env boundary: it has no @workspace/env, since Vite inlines
      // `SANITY_STUDIO_*`. Sanity Functions get their env from the blueprint.
      files: [
        "apps/studio/utils/constant.ts",
        "apps/studio/utils/helper.ts",
        "apps/studio/functions/**",
      ],
      rules: { "node/no-process-env": "off" },
    },
    {
      // Every `"use cache"` read goes through `sanityFetch`, which calls
      // `cacheLife({ revalidate: 10 })` in the caller's scope when the result
      // is empty, so new content shows up fast. Next allows one `cacheLife`
      // call per scope, and an explicit one in an outer scope stops an inner,
      // shorter lifetime from shortening it, so the callers keep the default.
      files: ["apps/web/**", "packages/sanity/**"],
      rules: { "roboto/require-cache-life": "off" },
    },
    {
      // The page builder's registries import every block by design: each new
      // block adds one more import (CLAUDE.md, "To add a new page builder
      // block").
      files: [
        "apps/web/src/components/pagebuilder.tsx",
        "packages/sanity-blocks/src/internal/page-builder-to-markdown.ts",
        "packages/sanity-blocks/src/sanity-blocks.ts",
        "packages/sanity/src/query.ts",
      ],
      rules: { "import/max-dependencies": "off" },
    },
    {
      // Old code over the size limits when this config came in. Splitting it
      // is a refactor, left to a cleanup job: remove a file from this list
      // once it fits. The limits stay errors for every other file.
      files: [
        "apps/studio/components/nested-pages-structure.ts",
        "apps/studio/components/slug-field-component.tsx",
        "apps/studio/functions/auto-redirect/index.ts",
        "apps/studio/sanity.config.ts",
        "apps/studio/structure.ts",
        "apps/studio/utils/slug-validation.ts",
        String.raw`apps/web/src/app/\[...slug\]/page.tsx`,
        "apps/web/src/app/api/ask/route.ts",
        "apps/web/src/app/api/markdown/route.ts",
        String.raw`apps/web/src/app/blog/\[slug\]/page.tsx`,
        "apps/web/src/app/blog/page.tsx",
        "apps/web/src/app/layout.tsx",
        "apps/web/src/app/llms.txt/route.ts",
        "apps/web/src/components/blog-page-content.tsx",
        "apps/web/src/components/blog-pagination.tsx",
        "apps/web/src/components/blog-search-layout.tsx",
        "apps/web/src/components/blog-search.tsx",
        "apps/web/src/components/breadcrumbs.tsx",
        "apps/web/src/components/copy-markdown-button.tsx",
        "apps/web/src/components/elements/table-of-content.tsx",
        "apps/web/src/components/footer-theme-toggle.tsx",
        "apps/web/src/components/footer.tsx",
        "apps/web/src/components/inline-text.tsx",
        "apps/web/src/components/json-ld.tsx",
        "apps/web/src/components/logo.tsx",
        "apps/web/src/components/mobile-menu.tsx",
        "apps/web/src/components/navbar.tsx",
        "apps/web/src/components/sticky-footer.tsx",
        "apps/web/src/lib/seo.ts",
        "packages/sanity-blocks/src/cta/index.tsx",
        "packages/sanity-blocks/src/faq-accordion/index.tsx",
        "packages/sanity-blocks/src/hero/hero-video.tsx",
        "packages/sanity-blocks/src/hero/hero.schema.ts",
        "packages/sanity-blocks/src/hero/index.tsx",
        "packages/sanity-blocks/src/internal/mux-video.tsx",
        "packages/sanity-blocks/src/internal/rich-text.tsx",
        "packages/sanity-blocks/src/logo-cloud/index.tsx",
        "packages/sanity-blocks/src/showcase-grid/index.tsx",
        "packages/sanity-blocks/src/social-grid/index.tsx",
        "packages/sanity-blocks/src/subscribe-newsletter/index.tsx",
        "packages/sanity/src/query.ts",
      ],
      rules: {
        "eslint/max-lines": "off",
        "eslint/max-lines-per-function": "off",
        "import/max-dependencies": "off",
      },
    },
    {
      // Playwright specs, not Vitest: each step waits for the one browser
      // before the next, and the fixtures read CI's env. A `.test.ts` name
      // here would mean a Vitest file.
      files: ["apps/web/tests/e2e/**"],
      // Loaded again here, or its rule settings below are ignored.
      plugins: ["vitest"],
      rules: {
        "eslint/no-await-in-loop": "off",
        "node/no-process-env": "off",
        "vitest/consistent-test-filename": "off",
      },
    },
  ],
});
