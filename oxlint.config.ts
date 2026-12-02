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
  ],
});
