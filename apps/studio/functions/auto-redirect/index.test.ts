import { beforeEach, describe, expect, it, vi } from "vitest";

interface Redirect {
  _id: string;
  status: string;
  source: { current: string };
  destination: { current: string };
}

// A tiny in-memory dataset behind the two client calls the Function makes.
// The status clause is applied only when the query has it, so dropping it
// from the Function makes a test below fail.
const store = vi.hoisted(() => ({
  redirects: [] as Redirect[],
  mutations: [] as unknown[],
  failWrites: false,
}));

vi.mock("@sanity/client", () => ({
  createClient: () => ({
    fetch: async (query: string, params: Record<string, string>) => {
      const { redirects } = store;

      if (query.endsWith("]._id")) {
        return Promise.resolve(
          redirects
            .filter(
              (r) =>
                r.destination.current === params.beforeSlug &&
                (!query.includes('status == "active"') ||
                  r.status === "active"),
            )
            .map((r) => r._id),
        );
      }

      if (query.includes("source.current == $slug")) {
        return Promise.resolve(
          redirects.find(
            (r) =>
              r.source.current === params.slug &&
              r.destination.current === params.beforeSlug,
          ) ?? null,
        );
      }

      if (query.includes("source.current == $beforeSlug")) {
        return Promise.resolve(
          redirects.find((r) => r.source.current === params.beforeSlug) ?? null,
        );
      }

      throw new Error(`Unexpected query: ${query}`);
    },
    mutate: async (mutations: unknown) => {
      if (store.failWrites) {
        return Promise.reject(new Error("write rejected"));
      }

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

const created = (from: string, to: string) => ({
  create: expect.objectContaining({
    _type: "redirect",
    status: "active",
    source: { current: from },
    destination: { current: to },
  }),
});

describe("auto-redirect", () => {
  beforeEach(() => {
    store.redirects = [];
    store.mutations = [];
    store.failWrites = false;
  });

  it("creates a redirect from the old slug to the new one", async () => {
    await rename("/a", "/b");

    expect(store.mutations).toEqual([[created("/a", "/b")]]);
  });

  it("points an existing redirect at the new slug so it resolves in one hop", async () => {
    store.redirects = [redirect("r-a", "/a", "/b")];

    await rename("/b", "/c");

    expect(store.mutations).toEqual([
      [
        { patch: { id: "r-a", set: { "destination.current": "/c" } } },
        created("/b", "/c"),
      ],
    ]);
  });

  it("leaves inactive redirects alone", async () => {
    store.redirects = [{ ...redirect("r-x", "/x", "/b"), status: "inactive" }];

    await rename("/b", "/c");

    expect(store.mutations).toEqual([[created("/b", "/c")]]);
  });

  it("writes nothing when the reverse redirect exists", async () => {
    store.redirects = [redirect("r-c", "/c", "/b")];

    await rename("/b", "/c");

    expect(store.mutations).toEqual([]);
  });

  it("throws when the write fails, instead of swallowing it", async () => {
    store.failWrites = true;

    await expect(rename("/a", "/b")).rejects.toThrow("write rejected");
  });
});
