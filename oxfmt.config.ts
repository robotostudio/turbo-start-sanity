import roboto from "@robotostudio/oxc-config/oxfmt";
import { defineConfig } from "oxfmt";

export default defineConfig({
  ...roboto,
  sortTailwindcss: {
    ...roboto.sortTailwindcss,
    stylesheet: "./packages/ui/src/styles/globals.css",
  },
  ignorePatterns: [
    // Installed agent skills: third-party text, which oxlint skips too.
    ".agents/**",
    ".claude/**",
    // Written by `sanity schema extract`.
    "apps/studio/schema.json",
  ],
});
