import { parse } from "groq-js";
import { describe, expect, it } from "vitest";

import * as queries from "./query";

// A GROQ syntax error otherwise surfaces only at the first request, or at
// build time when `redirects()` runs `queryRedirects`.
const exported = Object.entries(queries).filter(
  (entry): entry is [string, string] => typeof entry[1] === "string"
);

// groq-js resolves slice bounds at parse time, so `[$start...$end]` needs
// numbers; the other parameters only need to be bound.
const params = { category: "", end: 9, slug: "", start: 0 };

describe("GROQ queries", () => {
  it("exports every query this test parses", () => {
    expect(exported.length).toBeGreaterThanOrEqual(15);
  });

  it.each(exported)("%s parses", (_name, query) => {
    expect(() => parse(query, { params })).not.toThrow();
  });
});
