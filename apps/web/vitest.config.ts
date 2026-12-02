import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // tsconfig keeps JSX for Next; component tests need it compiled.
  oxc: { jsx: { runtime: "automatic" } },
  resolve: {
    // Workspace packages get their own pnpm copy of these (different peers),
    // so a `vi.mock` from a test here would miss the copy they import.
    dedupe: ["next", "next-sanity"],
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.{ts,tsx}"],
  },
});
