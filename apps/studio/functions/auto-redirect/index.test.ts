import { beforeEach, describe, expect, it, vi } from "vitest";

interface Redirect {
  _id: string;
  status: string;
  source: { current: string };
  destination: { current: string };
}

// A tiny in-memory dataset behind the client calls the Function makes. The
// fetch stub applies each filter clause only when the query has it, and hides
// drafts and release versions unless the query asks for the raw perspective, so dropping a clause
// or the perspective from the Function makes a test below fail.
interface Store {
  redirects: Redirect[];
  mutations: Mutation[][];
  failWrites: boolean;
}

const store = vi.hoisted((): Store => ({
  redirects: [],
  mutations: [],
  failWrites: false,
}));

function matches(
  query: string,
  params: Record<string, string>,
  r: Redirect,
): boolean {
  if (!query.includes('_type == "redirect"')) {
    throw new Error(`Query without a _type filter: ${query}`);
  }

  const clauses: [RegExp, (value: string) => boolean][] = [
    [/status == "active"/u, () => r.status === "active"],
    [/status != "active"/u, () => r.status !== "active"],
    [
      /!\(_id in path\("versions\.\*\*"\)\)/u,
      () => !r._id.startsWith("versions."),
    ],
    [/source\.current == \$(\w+)/u, (p) => r.source.current === params[p]],
    [
      /lower\(source\.current\) == lower\(\$(\w+)\)/u,
      (p) => r.source.current.toLowerCase() === params[p]?.toLowerCase(),
    ],
    [/source\.current != \$(\w+)/u, (p) => r.source.current !== params[p]],
    [
      /destination\.current == \$(\w+)/u,
      (p) => r.destination.current === params[p],
    ],
  ];

  return clauses.every(([pattern, test]) => {
    const match = query.match(pattern);

    return !match || test(match[1] || "");
  });
}

type Mutation =
  | { create: Omit<Redirect, "_id"> }
  | { patch: { id: string; set: Record<string, string> } };

// Write the mutations back into the store, so a test can run several renames
// in a row against what the earlier ones left.
function applyAll(mutations: Mutation[]) {
  for (const m of mutations) {
    if ("create" in m) {
      store.redirects.push({
        ...m.create,
        _id: `created-${store.redirects.length}`,
      });
      continue;
    }

    const doc = store.redirects.find((r) => r._id === m.patch.id);

    for (const [key, value] of Object.entries(m.patch.set)) {
      if (doc && key === "destination.current") {
        doc.destination = { current: value };
      } else if (doc && key === "status") {
        doc.status = value;
      }
    }
  }
}

// oxlint-disable-next-line roboto/no-module-mocking, vitest/prefer-import-in-mock -- the handler builds its client with createClient directly; a fetch/mutate stub fails the typed SanityClient
vi.mock("@sanity/client", () => ({
  createClient: () => ({
    fetch: async (
      query: string,
      params: Record<string, string>,
      options: { perspective?: string } = {},
    ) => {
      const visible = store.redirects.filter(
        (r) =>
          options.perspective === "raw" ||
          !(r._id.startsWith("drafts.") || r._id.startsWith("versions.")),
      );

      const found = visible.filter((r) => matches(query, params, r));

      if (query.endsWith("]._id")) {
        return Promise.resolve(found.map((r) => r._id));
      }

      if (query.endsWith("][0]")) {
        return Promise.resolve(found[0] ?? null);
      }

      throw new Error(`Unexpected query: ${query}`);
    },
    mutate: async (mutations: Mutation[]) => {
      if (store.failWrites) {
        return Promise.reject(new Error("write rejected"));
      }

      store.mutations.push(mutations);
      applyAll(mutations);

      return Promise.resolve({});
    },
  }),
}));

const { handler } = await import("./index");

async function rename(beforeSlug: string, slug: string) {
  // SAFETY: the handler reads only context.clientOptions and event.data.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the handler reads only context.clientOptions and event.data
  return handler({
    context: { clientOptions: {} },
    event: { data: { beforeSlug, slug } },
  } as Parameters<typeof handler>[0]);
}

function redirect(id: string, from: string, to: string): Redirect {
  return {
    _id: id,
    status: "active",
    source: { current: from },
    destination: { current: to },
  };
}

// `create` holds an asymmetric matcher, which vitest types as any.
interface CreateMatcher {
  create: unknown;
}

const created = (from: string, to: string): CreateMatcher => ({
  create: expect.objectContaining({
    _type: "redirect",
    status: "active",
    source: { current: from },
    destination: { current: to },
  }),
});

const repointed = (id: string, to: string) => ({
  patch: { id, set: { "destination.current": to } },
});

const reused = (id: string, to: string) => ({
  patch: {
    id,
    set: { status: "active", "destination.current": to, permanent: "true" },
  },
});

const deactivated = (id: string) => ({
  patch: { id, set: { status: "inactive" } },
});

describe("auto-redirect", () => {
  beforeEach(() => {
    store.redirects = [];
    store.mutations = [];
    store.failWrites = false;
  });

  it("creates a redirect from the old slug to the new one", async () => {
    await rename("/a", "/b");

    expect(store.mutations).toStrictEqual([[created("/a", "/b")]]);
  });

  it("points an existing redirect at the new slug so it resolves in one hop", async () => {
    store.redirects = [redirect("r-a", "/a", "/b")];

    await rename("/b", "/c");

    expect(store.mutations).toStrictEqual([
      [repointed("r-a", "/c"), created("/b", "/c")],
    ]);
  });

  it("repoints a draft redirect too, so publishing it later stays one hop", async () => {
    store.redirects = [
      redirect("r-a", "/a", "/b"),
      redirect("drafts.r-a", "/a", "/b"),
      redirect("drafts.r-x", "/x", "/b"),
      // A scheduled release locks its versions, so patching one would fail
      // the whole transaction: release versions are the editor's call.
      redirect("versions.rel.r-a", "/a", "/b"),
      // Unrelated to the rename.
      redirect("r-q", "/q", "/z"),
    ];

    await rename("/b", "/c");

    expect(store.mutations).toStrictEqual([
      [
        repointed("r-a", "/c"),
        repointed("drafts.r-a", "/c"),
        repointed("drafts.r-x", "/c"),
        created("/b", "/c"),
      ],
    ]);
  });

  it("leaves inactive redirects alone", async () => {
    store.redirects = [{ ...redirect("r-x", "/x", "/b"), status: "inactive" }];

    await rename("/b", "/c");

    expect(store.mutations).toStrictEqual([[created("/b", "/c")]]);
  });

  it("turns an inactive redirect from the old slug back on, pointed at the new one", async () => {
    store.redirects = [{ ...redirect("r-b", "/b", "/x"), status: "inactive" }];

    await rename("/b", "/c");

    // A second redirect from /b would fail the Studio's "source taken" check.
    expect(store.mutations).toStrictEqual([[reused("r-b", "/c")]]);
  });

  it("turns its draft back on too, so publishing the draft keeps it on", async () => {
    store.redirects = [
      { ...redirect("r-b", "/b", "/x"), status: "inactive" },
      { ...redirect("drafts.r-b", "/b", "/x"), status: "inactive" },
      { ...redirect("versions.rel.r-b", "/b", "/x"), status: "inactive" },
    ];

    await rename("/b", "/c");

    expect(store.mutations).toStrictEqual([
      [reused("r-b", "/c"), reused("drafts.r-b", "/c")],
    ]);
  });

  it("matches an inactive source in any case, like the Studio's check", async () => {
    store.redirects = [
      { ...redirect("r-b", "/Old-Page", "/x"), status: "inactive" },
    ];

    await rename("/old-page", "/c");

    expect(store.mutations).toStrictEqual([[reused("r-b", "/c")]]);
  });

  it("does not reuse an inactive redirect that only exists as a draft", async () => {
    store.redirects = [
      { ...redirect("drafts.r-b", "/b", "/x"), status: "inactive" },
    ];

    await rename("/b", "/c");

    expect(store.mutations).toStrictEqual([[created("/b", "/c")]]);
  });

  it("keeps one redirect per source through a -> b -> a -> b", async () => {
    await rename("/a", "/b");
    await rename("/b", "/a");
    await rename("/a", "/b");

    const live = store.redirects.map((r) => [
      r.source.current,
      r.destination.current,
      r.status,
    ]);

    expect(live).toStrictEqual([
      ["/a", "/b", "active"],
      ["/b", "/a", "inactive"],
    ]);
  });

  it("writes nothing when an active redirect from the old slug exists", async () => {
    store.redirects = [redirect("r-b", "/b", "/x")];

    await rename("/b", "/c");

    expect(store.mutations).toStrictEqual([]);
  });

  it("writes nothing when an active redirect from the old slug differs only in case", async () => {
    store.redirects = [redirect("r-b", "/Old-Page", "/x")];

    await rename("/old-page", "/c");

    expect(store.mutations).toStrictEqual([]);
  });

  it("still deactivates a redirect away from the live slug when one from the old slug exists", async () => {
    store.redirects = [
      redirect("r-b", "/b", "/x"),
      redirect("r-c", "/c", "/b"),
    ];

    await rename("/b", "/c");

    expect(store.mutations).toStrictEqual([[deactivated("r-c")]]);
  });

  it("on a rename back, deactivates the redirect away from the live slug", async () => {
    store.redirects = [redirect("r-a", "/a", "/b")];

    await rename("/b", "/a");

    // /a -> /b is deactivated, not repointed to /a -> /a.
    expect(store.mutations).toStrictEqual([
      [deactivated("r-a"), created("/b", "/a")],
    ]);
  });

  it("deactivates draft redirects away from the live slug too", async () => {
    store.redirects = [
      redirect("r-c", "/c", "/b"),
      redirect("drafts.r-c", "/c", "/b"),
      redirect("versions.rel.r-c", "/c", "/b"),
      { ...redirect("r-old", "/c", "/y"), status: "inactive" },
    ];

    await rename("/b", "/c");

    expect(store.mutations).toStrictEqual([
      [deactivated("r-c"), deactivated("drafts.r-c"), created("/b", "/c")],
    ]);
  });

  it.each([
    ["/a", "//evil.com"],
    ["//evil.com", "/a"],
    ["/a", "https://evil.com"],
    ["/a", String.raw`/\evil.com`],
    ["a", "/b"],
    // next.config.ts redirects() reads a source as a path-to-regexp pattern,
    // so any of these would catch every one-segment page.
    ["/:x", "/b"],
    ["/(.*)", "/b"],
    ["/a*", "/b"],
    ["/a+", "/b"],
    ["/a?b", "/b"],
    ["/a", "/b c"],
    // Dot-only segments and a trailing slash are not slugs the Studio writes.
    ["/..", "/b"],
    ["/a/../b", "/c"],
    ["/a/", "/b"],
    // Routes the web app owns: a redirect there would break the app itself.
    ["/old", "/api/revalidate-sync-tags"],
    ["/api", "/b"],
    ["/_next/static/x.js", "/b"],
    ["/blog", "/b"],
    ["/old", "/blog"],
    ["/robots.txt", "/b"],
    ["/sitemap.xml", "/b"],
    ["/llms.txt", "/b"],
    ["/favicon.ico", "/b"],
    // proxy.ts serves any "<page>.md" as Markdown.
    ["/about.md", "/b"],
  ])(
    "writes nothing for a slug that is not a site path: %s -> %s",
    async (beforeSlug, slug) => {
      await rename(beforeSlug, slug);

      expect(store.mutations).toStrictEqual([]);
    },
  );

  it.each([
    "/a/b-c",
    "/blog/my-post-2",
    "/about-us/team",
    "/apis",
    "/v1.2",
    "/blogging",
    "/blog/x",
    "/robots",
  ])("accepts a slug the Studio's validator accepts: %s", async (slug) => {
    await rename("/old", slug);

    expect(store.mutations).toStrictEqual([[created("/old", slug)]]);
  });

  it("rejects a long non-path slug quickly, without catastrophic backtracking", async () => {
    const started = performance.now();

    await rename("/a", `/${"a".repeat(40)}!`);

    expect(store.mutations).toStrictEqual([]);
    expect(performance.now() - started).toBeLessThan(100);
  });

  it("throws when the write fails, instead of swallowing it", async () => {
    store.failWrites = true;

    await expect(rename("/a", "/b")).rejects.toThrow("write rejected");
  });
});
