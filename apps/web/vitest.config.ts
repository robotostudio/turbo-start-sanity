import path from "node:path";

import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    // Workspace packages get their own isolated copy of these (different peers),
    // so a `vi.mock` from a test here would miss the copy they import.
    dedupe: ["next", "next-sanity"],
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.{ts,tsx}"],
  },
});
