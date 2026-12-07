import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

import { expect, test } from "vitest";

import * as lucideMock from "./lucide-react.mock";

const SRC_DIR = join(import.meta.dirname, "../..");

const LUCIDE_IMPORT = /import\s*\{([^}]+)\}\s*from\s*"lucide-react"/gu;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);

    if (entry.isDirectory()) {
      return sourceFiles(full);
    }

    return /\.tsx?$/u.test(entry.name) ? [full] : [];
  });
}

function iconNames(source: string): string[] {
  return [...source.matchAll(LUCIDE_IMPORT)]
    .flatMap((match) => (match[1] || "").split(","))
    .flatMap((name) => {
      const identifier = name.replace(/\btype\b/u, "").trim();

      return identifier ? [identifier] : [];
    });
}

function importedIcons(): Set<string> {
  return new Set(
    sourceFiles(SRC_DIR).flatMap((file) =>
      iconNames(readFileSync(file, "utf8")),
    ),
  );
}

// A lucide icon that is imported by a component but missing from the mock
// resolves to `undefined`, and React fails the entire render with "Element
// type is invalid" — which reads as an unrelated component bug.
test("every lucide icon used in src is stubbed in the mock", () => {
  const missing = [...importedIcons()].filter((icon) => !(icon in lucideMock));

  expect(missing).toStrictEqual([]);
});

// `require` skips the Vite alias that points `lucide-react` at the mock.
function loadRealLucide(): object {
  const realLucide: unknown = createRequire(import.meta.url)("lucide-react");

  if (!(realLucide instanceof Object)) {
    throw new TypeError("lucide-react did not load as a module object");
  }

  return realLucide;
}

// The reverse gap: a stub for an icon lucide no longer exports (v1 dropped the
// brand icons) lets a test render an import that fails in production.
test("every icon stubbed in the mock is a real lucide export", () => {
  const realLucide = loadRealLucide();

  const stale = Object.keys(lucideMock).filter((icon) => !(icon in realLucide));

  expect(stale).toStrictEqual([]);
});
