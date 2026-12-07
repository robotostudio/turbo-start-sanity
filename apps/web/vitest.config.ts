import path from "node:path";

import { defineConfig } from "vitest/config";

export default defineConfig({
  // tsconfig keeps JSX as-is for Next, so a test that imports a component
  // needs the transform here.
  oxc: { jsx: { runtime: "automatic" } },
  resolve: {
    // Workspace packages get their own isolated copy of these (different peers),
    // so a `vi.mock` from a test here would miss the copy they import.
    dedupe: ["next", "next-sanity"],
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      // Next aliases `server-only` itself; Vitest would load the throwing
      // default export.
      "server-only": path.resolve(
        import.meta.dirname,
        "src/test/server-only.mock.ts",
      ),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.{ts,tsx}"],
  },
});
