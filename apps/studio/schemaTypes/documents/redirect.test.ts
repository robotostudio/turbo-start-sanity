import { describe, expect, it } from "vitest";

import {
  findRedirectLoop,
  isSourceTaken,
  validateRedirectDestination,
  validateRedirectSource,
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

describe("isSourceTaken", () => {
  it("rejects a second redirect from the same source", () => {
    const existing = [{ source: "/a", destination: "/c" }];
    expect(isSourceTaken("/a", existing)).toBe(true);
  });

  it("treats a source in other capitals as taken", () => {
    const existing = [{ source: "/Old-Page.html", destination: "/c" }];
    expect(isSourceTaken("/old-page.html", existing)).toBe(true);
  });

  it("allows a new source", () => {
    const existing = [{ source: "/a", destination: "/c" }];
    expect(isSourceTaken("/b", existing)).toBe(false);
  });
});

describe("findRedirectLoop ignores case, like Next", () => {
  it("rejects a loop that differs only in capitals", () => {
    const existing = [{ source: "/b", destination: "/old-page" }];
    expect(
      findRedirectLoop({ source: "/Old-Page", destination: "/b" }, existing)
    ).toEqual(["/Old-Page", "/b", "/old-page"]);
  });
});

describe("validateRedirectSource", () => {
  it.each([
    "/old-page",
    "/blog/old-post",
    "/",
    "/old-page.html",
    "/about.php",
    "/Old-Page",
    "/old_page",
    "/Archive/2019/Old_Post.HTML",
  ])("accepts %s", (path) => {
    expect(validateRedirectSource(path)).toBe(true);
  });

  it.each([
    ["/old:page", ":"],
    ["/old(page)", "("],
    ["/old*", "*"],
    ["/old+page", "+"],
    ["/old{page}", "{"],
  ])("rejects %s", (path, character) => {
    expect(validateRedirectSource(path)).toBe(
      `The URL can't contain "${character}". Remove it or replace it with a hyphen.`
    );
  });

  it.each(["/old?page=1", "/old.html?ref=x", "/old?"])(
    "rejects the query in %s",
    (path) => {
      expect(validateRedirectSource(path)).toBe(
        "Leave out the ? and everything after it. Redirects match the page address only."
      );
    }
  );

  it("rejects the fragment in /old#section", () => {
    expect(validateRedirectSource("/old#section")).toBe(
      "Leave out the # and everything after it. Redirects match the page address only."
    );
  });

  it("rejects a trailing slash", () => {
    expect(validateRedirectSource("/my-post/")).toBe(
      "Leave off the / at the end"
    );
  });

  it("needs a leading slash", () => {
    expect(validateRedirectSource("old-page")).toBe(
      "The URL must start with a forward slash (/)"
    );
  });
});

describe("validateRedirectDestination", () => {
  it.each(["/new-page", "/blog/new-post", "/"])("accepts %s", (path) => {
    expect(validateRedirectDestination(path)).toBe(true);
  });

  it.each(["/new:page", "/New-Page", "/new_page", "/new.html", "new-page"])(
    "rejects %s",
    (path) => {
      expect(validateRedirectDestination(path)).not.toBe(true);
    }
  );
});
