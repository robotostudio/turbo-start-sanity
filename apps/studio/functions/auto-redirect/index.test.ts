import { beforeEach, describe, expect, it, vi } from "vitest";

type Redirect = {
  _id: string;
  status: string;
  source: { current: string };
  destination: { current: string };
};

// A tiny in-memory dataset behind the three client calls the Function makes.
const store = vi.hoisted(() => ({
  redirects: [] as Redirect[],
  created: [] as unknown[],
  mutations: [] as unknown[],
}));

vi.mock("@sanity/client", () => ({
  createClient: () => ({
    fetch: (query: string, params: Record<string, string>) => {
      const { redirects } = store;
      if (query.includes("destination.current == $beforeSlug")) {
        if (query.includes("source.current == $slug")) {
          return Promise.resolve(
            redirects.find(
              (r) =>
                r.source.current === params.slug &&
                r.destination.current === params.beforeSlug
            ) ?? null
          );
        }
        return Promise.resolve(
          redirects
            .filter(
              (r) =>
                r.status === "active" &&
                r.destination.current === params.beforeSlug
            )
            .map((r) => r._id)
        );
      }
      if (query.includes("source.current == $beforeSlug")) {
        return Promise.resolve(
          redirects.find((r) => r.source.current === params.beforeSlug) ?? null
        );
      }
      throw new Error(`Unexpected query: ${query}`);
    },
    create: (doc: unknown) => {
      store.created.push(doc);
      return Promise.resolve({ _id: "new", ...(doc as object) });
    },
    mutate: (mutations: unknown) => {
      store.mutations.push(mutations);
      return Promise.resolve({});
    },
  }),
}));

const { handler } = await import("./index");

function rename(beforeSlug: string, slug: string) {
  // The handler only reads clientOptions and event.data.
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

describe("auto-redirect", () => {
  beforeEach(() => {
    store.redirects = [];
    store.created = [];
    store.mutations = [];
  });

  it("creates a redirect from the old slug to the new one", async () => {
    await rename("/a", "/b");

    expect(store.created).toEqual([
      expect.objectContaining({
        _type: "redirect",
        status: "active",
        source: { current: "/a" },
        destination: { current: "/b" },
      }),
    ]);
  });

  it("points an existing redirect at the new slug so it resolves in one hop", async () => {
    store.redirects = [redirect("r-a", "/a", "/b")];

    await rename("/b", "/c");

    expect(store.mutations).toEqual([
      [{ patch: { id: "r-a", set: { "destination.current": "/c" } } }],
    ]);
    expect(store.created).toEqual([
      expect.objectContaining({
        source: { current: "/b" },
        destination: { current: "/c" },
      }),
    ]);
  });

  it("does nothing when the reverse redirect exists", async () => {
    store.redirects = [redirect("r-c", "/c", "/b")];

    await rename("/b", "/c");

    expect(store.created).toEqual([]);
    expect(store.mutations).toEqual([]);
  });
});
