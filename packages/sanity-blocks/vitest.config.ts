import path from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      {
        find: /^@workspace\/sanity-blocks$/,
        replacement: path.resolve(import.meta.dirname, "src/sanity-blocks.ts"),
      },
      {
        find: /^@workspace\/sanity-blocks\/(.*)$/,
        replacement: `${path.resolve(import.meta.dirname, "src")}/$1`,
      },
      {
        find: /^@workspace\/env\/client$/,
        replacement: path.resolve(
          import.meta.dirname,
          "src/internal/testing/env.mock.ts"
        ),
      },
      {
        find: /^@workspace\/ui\/(.*)$/,
        replacement: `${path.resolve(import.meta.dirname, "../ui/src")}/$1`,
      },
      {
        find: "@workspace/logger",
        replacement: path.resolve(
          import.meta.dirname,
          "../logger/src/index.ts"
        ),
      },
      {
        find: "lucide-react/dynamic",
        replacement: path.resolve(
          import.meta.dirname,
          "src/internal/testing/lucide-react-dynamic.mock.tsx"
        ),
      },
      {
        find: "lucide-react",
        replacement: path.resolve(
          import.meta.dirname,
          "src/internal/testing/lucide-react.mock.tsx"
        ),
      },
      {
        find: "next/link",
        replacement: path.resolve(
          import.meta.dirname,
          "src/internal/testing/next-link.mock.tsx"
        ),
      },
    ],
  },
  test: {
    environment: "node",
    globals: true,
    include: ["src/**/*.test.{ts,tsx}"],
    coverage: {
      // `pnpm test` passes --coverage, so CI fails when this drops; a
      // filtered run (`vitest run src/cta`) skips it.
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/**/*.test.{ts,tsx}", "src/internal/testing/**"],
      reporter: ["text-summary"],
      // Floor at the measured baseline (60.06% on 2026-12-02); raise it as tests land.
      thresholds: { lines: 60 },
    },
  },
});
