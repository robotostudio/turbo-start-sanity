import { evaluate, parse } from "groq-js";
import { describe, expect, it } from "vitest";

import {
  ACTIVE_REDIRECTS_QUERY,
  findRedirectLoop,
  type RedirectPair,
  SOURCE_TAKEN_QUERY,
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

describe("SOURCE_TAKEN_QUERY", () => {
  const dataset = [
    { _id: "other", _type: "redirect", source: { current: "/Old-Page.html" } },
    {
      _id: "inactive",
      _type: "redirect",
      status: "inactive",
      source: { current: "/archived" },
    },
    { _id: "me", _type: "redirect", source: { current: "/mine" } },
    { _id: "drafts.me", _type: "redirect", source: { current: "/mine" } },
    { _id: "versions.r1.me", _type: "redirect", source: { current: "/mine" } },
    { _id: "page", _type: "page", source: { current: "/elsewhere" } },
  ];

  async function countTaken(source: string): Promise<number> {
    const result = await evaluate(parse(SOURCE_TAKEN_QUERY), {
      dataset,
      params: { draft: "drafts.me", published: "me", source },
    });
    return (await result.get()) as number;
  }

  it("finds another redirect from the same source, in any case", async () => {
    expect(await countTaken("/old-page.html")).toBe(1);
  });

  it("counts an inactive redirect", async () => {
    expect(await countTaken("/archived")).toBe(1);
  });

  it("ignores this redirect's own published, draft and release copies", async () => {
    expect(await countTaken("/mine")).toBe(0);
  });

  it("ignores other document types and new sources", async () => {
    expect(await countTaken("/elsewhere")).toBe(0);
    expect(await countTaken("/new")).toBe(0);
  });
});

describe("ACTIVE_REDIRECTS_QUERY", () => {
  // [_id, status, source, destination]; undefined leaves the field out.
  const rows: [string, string, string?, string?][] = [
    ["live", "active", "/b", "/a"],
    ["inactive", "inactive", "/c", "/a"],
    ["drafts.other", "active", "/d", "/a"],
    ["versions.r1.other", "active", "/e", "/a"],
    ["no-destination", "active", "/f", undefined],
    ["no-source", "active", undefined, "/a"],
    ["drafts.me", "active", "/a", "/b"],
    ["edited", "active", "/h", "/a"],
    ["versions.r2.edited", "active", "/h", "/z"],
    ["versions.r2.sibling", "active", "/g", "/a"],
    ["versions.r2.me", "active", "/a", "/g"],
    ["removed", "active", "/i", "/a"],
    ["versions.r2.removed", "active", "/i", "/a"],
  ];
  const dataset = rows.map(([_id, status, source, destination]) => ({
    _id,
    _type: "redirect",
    status,
    ...(source && { source: { current: source } }),
    ...(destination && { destination: { current: destination } }),
    ...(_id === "versions.r2.removed" && { _system: { delete: true } }),
  }));

  async function otherRedirects(release: string): Promise<RedirectPair[]> {
    const result = await evaluate(parse(ACTIVE_REDIRECTS_QUERY), {
      dataset,
      params: { draft: "drafts.me", published: "me", release },
    });
    return (await result.get()) as RedirectPair[];
  }

  it("returns only other published, active, complete redirects", async () => {
    expect(await otherRedirects("")).toEqual([
      { source: "/b", destination: "/a" },
      { source: "/h", destination: "/a" },
      { source: "/i", destination: "/a" },
    ]);
  });

  it("lays this redirect's release over the published ones", async () => {
    expect(await otherRedirects("r2")).toEqual([
      { source: "/b", destination: "/a" },
      { source: "/h", destination: "/z" },
      { source: "/g", destination: "/a" },
    ]);
  });

  it("catches a loop between two redirects in one release", async () => {
    expect(
      findRedirectLoop(
        { source: "/a", destination: "/g" },
        await otherRedirects("r2")
      )
    ).toEqual(["/a", "/g", "/a"]);
  });

  // auto-redirect, on a rename of /b back to /a, switches /a -> /b off and
  // writes /b -> /a. Publishing /b -> /a must not see a loop then.
  async function loopFor(status: string) {
    const result = await evaluate(parse(ACTIVE_REDIRECTS_QUERY), {
      dataset: [
        {
          _id: "r-a",
          _type: "redirect",
          status,
          source: { current: "/a" },
          destination: { current: "/b" },
        },
      ],
      params: { draft: "drafts.r-b", published: "r-b", release: "" },
    });
    return findRedirectLoop(
      { source: "/b", destination: "/a" },
      (await result.get()) as RedirectPair[]
    );
  }

  it("flags an active redirect back to the same URL", async () => {
    expect(await loopFor("active")).toEqual(["/b", "/a", "/b"]);
  });

  it("ignores an inactive one, so a rename back can still be published", async () => {
    expect(await loopFor("inactive")).toBe(null);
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
    ["/old\\page", "\\"],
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
