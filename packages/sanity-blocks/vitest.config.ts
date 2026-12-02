import path from "node:path";

import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      {
        find: /^@workspace\/sanity-blocks$/u,
        replacement: path.resolve(import.meta.dirname, "src/sanity-blocks.ts"),
      },
      {
        find: /^@workspace\/sanity-blocks\/(.*)$/u,
        replacement: `${path.resolve(import.meta.dirname, "src")}/$1`,
      },
      {
        find: /^@workspace\/env\/client$/u,
        replacement: path.resolve(
          import.meta.dirname,
          "src/internal/testing/env.mock.ts",
        ),
      },
      {
        find: /^@workspace\/ui\/(.*)$/u,
        replacement: `${path.resolve(import.meta.dirname, "../ui/src")}/$1`,
      },
      {
        find: "@workspace/logger",
        replacement: path.resolve(
          import.meta.dirname,
          "../logger/src/index.ts",
        ),
      },
      {
        find: "lucide-react/dynamic",
        replacement: path.resolve(
          import.meta.dirname,
          "src/internal/testing/lucide-react-dynamic.mock.tsx",
        ),
      },
      {
        find: "lucide-react",
        replacement: path.resolve(
          import.meta.dirname,
          "src/internal/testing/lucide-react.mock.tsx",
        ),
      },
      {
        find: "next/link",
        replacement: path.resolve(
          import.meta.dirname,
          "src/internal/testing/next-link.mock.tsx",
        ),
      },
    ],
  },
  test: {
    environment: "node",
    globals: true,
    include: ["src/**/*.test.{ts,tsx}"],
    coverage: {
      // Only `test:coverage` (what CI runs) passes --coverage, so `test`,
      // filtered or not, never checks the threshold.
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/**/*.test.{ts,tsx}", "src/internal/testing/**"],
      reporter: ["text-summary"],
      // Baseline 60.06% on 2026-12-02. The floor sits 5 points under it
      // because a new block needs a Markdown test but no component test, so
      // a typical block's untested index.tsx alone must not fail CI. Raise it as tests land.
      thresholds: { lines: 55 },
    },
  },
});
