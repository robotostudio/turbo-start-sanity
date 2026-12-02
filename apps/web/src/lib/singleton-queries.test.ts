import * as queries from "@workspace/sanity/query";
import { describe, expect, it } from "vitest";

// The Studio structure opens each singleton by `documentId(type)`, so the
// canonical document's `_id` is its type name. A query that filters on the
// type alone returns whichever copy `[0]` lands on once a second one exists.
const SINGLETON_TYPES: readonly string[] = [
  "homePage",
  "blogIndex",
  "settings",
  "footer",
  "navbar",
];

const TYPE_FILTER = /\*\[\s*_type\s*==\s*"(\w+)"([^\]]*)\]/gu;

const singletonFilters = Object.entries(queries).flatMap(([name, query]) =>
  typeof query === "string"
    ? [...query.matchAll(TYPE_FILTER)].flatMap(([filter, type, rest]) =>
        type && SINGLETON_TYPES.includes(type)
          ? [
              {
                type,
                label: `${name}: ${filter}`,
                pinned: (rest || "").includes(`&& _id == "${type}"`),
              },
            ]
          : [],
      )
    : [],
);

const byText = (a: string, b: string) => a.localeCompare(b);

describe("singleton queries", () => {
  it("finds a query for every singleton type", () => {
    const found = new Set(singletonFilters.map(({ type }) => type));

    expect([...found].toSorted(byText)).toStrictEqual(
      SINGLETON_TYPES.toSorted(byText),
    );
  });

  it("pin every singleton filter to its canonical _id", () => {
    const unpinned = singletonFilters
      .filter(({ pinned }) => !pinned)
      .map(({ label }) => label);

    expect(unpinned).toStrictEqual([]);
  });
});
