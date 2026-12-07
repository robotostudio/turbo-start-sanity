import { parse } from "groq-js";
import { describe, expect, it } from "vitest";

import * as queries from "./query";

// A GROQ syntax error otherwise surfaces only at the first request, or at
// build time when `redirects()` runs `queryRedirects`.
const exported = Object.entries(queries);

// groq-js resolves slice bounds at parse time, so `[$start...$end]` needs
// numbers; the other parameters only need to be bound.
const params = { category: "", end: 9, slug: "", start: 0 };

describe("the GROQ queries", () => {
  it("finds the exported queries", () => {
    expect(exported.length).toBeGreaterThanOrEqual(14);
  });

  it.each(exported)("%s parses", (_name, query) => {
    expect(() => parse(query, { params })).not.toThrow();
  });
});
