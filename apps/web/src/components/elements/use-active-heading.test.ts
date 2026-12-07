import { describe, expect, it } from "vitest";

import { headingSlugs } from "./use-active-heading";

describe("headingSlugs()", () => {
  it("gives no slugs for a page with no headings", () => {
    // `querySelector("#")` throws, so an empty slug must never reach it.
    expect(headingSlugs("")).toStrictEqual([]);
  });

  it("splits the joined slugs in page order", () => {
    expect(headingSlugs("intro|setup")).toStrictEqual(["intro", "setup"]);
  });
});
