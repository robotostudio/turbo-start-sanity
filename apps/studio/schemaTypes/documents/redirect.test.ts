import { evaluate, parse } from "groq-js";
import { describe, expect, it } from "vitest";

import {
  ACTIVE_REDIRECTS_QUERY,
  findRedirectLoop,
  SOURCE_TAKEN_QUERY,
  validateRedirectDestination,
  validateRedirectSource,
} from "./redirect-rules";
import type { RedirectPair } from "./redirect-rules";

// groq-js returns `any`; each caller names the shape its query projects.
async function groq<T>(
  query: string,
  dataset: object[],
  params: Record<string, string>,
): Promise<T> {
  const result = await evaluate(parse(query), { dataset, params });

  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- SAFETY: T is the shape of the caller's GROQ projection, run over the caller's own fixture.
  return (await result.get()) as T;
}

describe(findRedirectLoop, () => {
  it("allows two sources to share one destination", () => {
    const existing = [{ source: "/a", destination: "/c" }];

    expect(
      findRedirectLoop({ source: "/b", destination: "/c" }, existing),
    ).toBeNull();
  });

  it("allows a chain that ends somewhere else", () => {
    const existing = [{ source: "/b", destination: "/c" }];

    expect(
      findRedirectLoop({ source: "/a", destination: "/b" }, existing),
    ).toBeNull();
  });

  it("rejects a redirect that points back at its own source", () => {
    const existing = [{ source: "/b", destination: "/a" }];

    expect(
      findRedirectLoop({ source: "/a", destination: "/b" }, existing),
    ).toStrictEqual(["/a", "/b", "/a"]);
  });

  it("rejects a longer loop through other redirects", () => {
    const existing = [
      { source: "/b", destination: "/c" },
      { source: "/c", destination: "/a" },
    ];

    expect(
      findRedirectLoop({ source: "/a", destination: "/b" }, existing),
    ).toStrictEqual(["/a", "/b", "/c", "/a"]);
  });

  it("stops on a loop that does not include the new redirect", () => {
    const existing = [
      { source: "/b", destination: "/c" },
      { source: "/c", destination: "/b" },
    ];

    expect(
      findRedirectLoop({ source: "/a", destination: "/b" }, existing),
    ).toBeNull();
  });
});

describe(SOURCE_TAKEN_QUERY, () => {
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

  async function countTaken(source: string) {
    return groq<number>(SOURCE_TAKEN_QUERY, dataset, {
      draft: "drafts.me",
      published: "me",
      source,
    });
  }

  it("finds another redirect from the same source, in any case", async () => {
    await expect(countTaken("/old-page.html")).resolves.toBe(1);
  });

  it("counts an inactive redirect", async () => {
    await expect(countTaken("/archived")).resolves.toBe(1);
  });

  it("ignores this redirect's own published, draft and release copies", async () => {
    await expect(countTaken("/mine")).resolves.toBe(0);
  });

  it("ignores other document types and new sources", async () => {
    await expect(countTaken("/elsewhere")).resolves.toBe(0);
    await expect(countTaken("/new")).resolves.toBe(0);
  });
});

interface RedirectRow {
  _id: string;
  _type: string;
  status: string;
  source?: { current: string };
  destination?: { current: string };
  _system?: { delete: boolean };
}

describe(ACTIVE_REDIRECTS_QUERY, () => {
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

  const dataset = rows.map(([_id, status, source, destination]) => {
    const doc: RedirectRow = { _id, _type: "redirect", status };

    if (source) {
      doc.source = { current: source };
    }

    if (destination) {
      doc.destination = { current: destination };
    }

    if (_id === "versions.r2.removed") {
      doc._system = { delete: true };
    }

    return doc;
  });

  async function otherRedirects(release: string) {
    return groq<RedirectPair[]>(ACTIVE_REDIRECTS_QUERY, dataset, {
      draft: "drafts.me",
      published: "me",
      release,
    });
  }

  it("returns only other published, active, complete redirects", async () => {
    await expect(otherRedirects("")).resolves.toStrictEqual([
      { source: "/b", destination: "/a" },
      { source: "/h", destination: "/a" },
      { source: "/i", destination: "/a" },
    ]);
  });

  it("lays this redirect's release over the published ones", async () => {
    await expect(otherRedirects("r2")).resolves.toStrictEqual([
      { source: "/b", destination: "/a" },
      { source: "/h", destination: "/z" },
      { source: "/g", destination: "/a" },
    ]);
  });

  it("catches a loop between two redirects in one release", async () => {
    expect(
      findRedirectLoop(
        { source: "/a", destination: "/g" },
        await otherRedirects("r2"),
      ),
    ).toStrictEqual(["/a", "/g", "/a"]);
  });

  // auto-redirect, on a rename of /b back to /a, switches /a -> /b off and
  // writes /b -> /a. Publishing /b -> /a must not see a loop then.
  async function loopFor(status: string) {
    const existing = await groq<RedirectPair[]>(
      ACTIVE_REDIRECTS_QUERY,
      [
        {
          _id: "r-a",
          _type: "redirect",
          status,
          source: { current: "/a" },
          destination: { current: "/b" },
        },
      ],
      { draft: "drafts.r-b", published: "r-b", release: "" },
    );

    return findRedirectLoop({ source: "/b", destination: "/a" }, existing);
  }

  it("flags an active redirect back to the same URL", async () => {
    await expect(loopFor("active")).resolves.toStrictEqual(["/b", "/a", "/b"]);
  });

  it("ignores an inactive one, so a rename back can still be published", async () => {
    await expect(loopFor("inactive")).resolves.toBeNull();
  });
});

describe("findRedirectLoop ignores case, like Next", () => {
  it("rejects a loop that differs only in capitals", () => {
    const existing = [{ source: "/b", destination: "/old-page" }];

    expect(
      findRedirectLoop({ source: "/Old-Page", destination: "/b" }, existing),
    ).toStrictEqual(["/Old-Page", "/b", "/old-page"]);
  });
});

describe(validateRedirectSource, () => {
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
    [String.raw`/old\page`, "\\"],
  ])("rejects %s", (path, character) => {
    expect(validateRedirectSource(path)).toBe(
      `The URL can't contain "${character}". Remove it or replace it with a hyphen.`,
    );
  });

  it.each(["/old?page=1", "/old.html?ref=x", "/old?"])(
    "rejects the query in %s",
    (path) => {
      expect(validateRedirectSource(path)).toBe(
        "Leave out the ? and everything after it. Redirects match the page address only.",
      );
    },
  );

  it("rejects the fragment in /old#section", () => {
    expect(validateRedirectSource("/old#section")).toBe(
      "Leave out the # and everything after it. Redirects match the page address only.",
    );
  });

  it("rejects a trailing slash", () => {
    expect(validateRedirectSource("/my-post/")).toBe(
      "Leave off the / at the end",
    );
  });

  it("needs a leading slash", () => {
    expect(validateRedirectSource("old-page")).toBe(
      "The URL must start with a forward slash (/)",
    );
  });
});

describe(validateRedirectDestination, () => {
  it.each(["/new-page", "/blog/new-post", "/"])("accepts %s", (path) => {
    expect(validateRedirectDestination(path)).toBe(true);
  });

  it.each(["/new:page", "/New-Page", "/new_page", "/new.html", "new-page"])(
    "rejects %s",
    (path) => {
      expect(validateRedirectDestination(path)).not.toBe(true);
    },
  );
});
