import { describe, expect, it } from "vitest";

import {
  findRedirectLoop,
  isSourceTaken,
  validateRedirectDestination,
  validateRedirectPath,
} from "./redirect-rules";

describe("findRedirectLoop", () => {
  it("allows two sources to share one destination", () => {
    const existing = [{ source: "/a", destination: "/c" }];
    expect(
      findRedirectLoop({ source: "/b", destination: "/c" }, existing)
    ).toBe(null);
  });

  it("allows a chain that ends somewhere else", () => {
    const existing = [{ source: "/b", destination: "/c" }];
    expect(
      findRedirectLoop({ source: "/a", destination: "/b" }, existing)
    ).toBe(null);
  });

  it("rejects a redirect that points back at its own source", () => {
    const existing = [{ source: "/b", destination: "/a" }];
    expect(
      findRedirectLoop({ source: "/a", destination: "/b" }, existing)
    ).toEqual(["/a", "/b", "/a"]);
  });

  it("rejects a longer loop through other redirects", () => {
    const existing = [
      { source: "/b", destination: "/c" },
      { source: "/c", destination: "/a" },
    ];
    expect(
      findRedirectLoop({ source: "/a", destination: "/b" }, existing)
    ).toEqual(["/a", "/b", "/c", "/a"]);
  });

  it("stops on a loop that does not include the new redirect", () => {
    const existing = [
      { source: "/b", destination: "/c" },
      { source: "/c", destination: "/b" },
    ];
    expect(
      findRedirectLoop({ source: "/a", destination: "/b" }, existing)
    ).toBe(null);
  });
});

describe("findRedirectLoop with placeholders", () => {
  it("rejects a placeholder source whose destination it also matches", () => {
    expect(
      findRedirectLoop({ source: "/blog/:slug", destination: "/blog/new" }, [])
    ).toEqual(["/blog/:slug", "/blog/new"]);
  });

  it("rejects a loop through an existing placeholder redirect", () => {
    const existing = [{ source: "/news/:slug", destination: "/blog/:slug" }];
    expect(
      findRedirectLoop(
        { source: "/blog/old", destination: "/news/old" },
        existing
      )
    ).toEqual(["/blog/old", "/news/old", "/blog/old"]);
  });

  it("allows a placeholder redirect that lands on another slug", () => {
    const existing = [{ source: "/news/:slug", destination: "/blog/:slug" }];
    expect(
      findRedirectLoop(
        { source: "/blog/old", destination: "/news/new" },
        existing
      )
    ).toBe(null);
  });

  it("allows moving a whole section", () => {
    expect(
      findRedirectLoop(
        { source: "/blog/:slug", destination: "/news/:slug" },
        []
      )
    ).toBe(null);
  });
});

describe("isSourceTaken", () => {
  it("rejects a second redirect from the same source", () => {
    const existing = [{ source: "/a", destination: "/c" }];
    expect(isSourceTaken("/a", existing)).toBe(true);
  });

  it("allows a new source", () => {
    const existing = [{ source: "/a", destination: "/c" }];
    expect(isSourceTaken("/b", existing)).toBe(false);
  });
});

describe("validateRedirectPath", () => {
  it.each(["/old-page", "/blog/old-post", "/", "/blog/:slug"])(
    "accepts %s",
    (path) => {
      expect(validateRedirectPath(path)).toBe(true);
    }
  );

  it.each([
    "/old:page",
    "/old(page)",
    "/old*",
    "/old+page",
    "/old?page=1",
    "/blog/:slug*",
    "old-page",
  ])("rejects %s", (path) => {
    expect(validateRedirectPath(path)).not.toBe(true);
  });

  it("explains a rejected character in plain words", () => {
    expect(validateRedirectPath("/old:page")).toBe(
      "Only lowercase letters, numbers, and hyphens are allowed."
    );
  });
});

describe("validateRedirectDestination", () => {
  it("accepts a placeholder the source also has", () => {
    expect(validateRedirectDestination("/news/:slug", "/blog/:slug")).toBe(
      true
    );
  });

  it("rejects a placeholder the source does not have", () => {
    expect(validateRedirectDestination("/news/:slug", "/blog/old")).toBe(
      'The source has no ":slug" part, so the destination can\'t use it.'
    );
  });
});
