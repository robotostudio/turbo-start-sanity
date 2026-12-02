import type { Mutation } from "@sanity/client";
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
interface Store {
  redirects: Redirect[];
  mutations: Mutation[][];
  failWrites: boolean;
}

const store: Store = vi.hoisted(() => ({
  redirects: [],
  mutations: [],
  failWrites: false,
}));

// A partial client, which the typed `vi.mock(import(…))` form rejects.
// oxlint-disable-next-line roboto/no-module-mocking, vitest/prefer-import-in-mock -- the Function builds its client with `createClient` from @sanity/client; no seam to inject
vi.mock("@sanity/client", () => ({
  createClient: () => ({
    fetch: (query: string, params: Record<string, string>) => {
      const { redirects } = store;

      if (query.endsWith("]._id")) {
        return redirects
          .filter(
            (r) =>
              r.destination.current === params.beforeSlug &&
              (!query.includes('status == "active"') || r.status === "active"),
          )
          .map((r) => r._id);
      }

      if (query.includes("source.current == $slug")) {
        return (
          redirects.find(
            (r) =>
              r.source.current === params.slug &&
              r.destination.current === params.beforeSlug,
          ) ?? null
        );
      }

      if (query.includes("source.current == $beforeSlug")) {
        return (
          redirects.find((r) => r.source.current === params.beforeSlug) ?? null
        );
      }

      throw new Error(`Unexpected query: ${query}`);
    },
    mutate: (mutations: Mutation[]) => {
      if (store.failWrites) {
        throw new Error("write rejected");
      }

      store.mutations.push(mutations);

      return {};
    },
  }),
}));

const { handler } = await import("./index");

async function rename(beforeSlug: string, slug: string) {
  // SAFETY: the handler reads only context.clientOptions and event.data.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the handler reads only context.clientOptions and event.data
  const envelope = {
    context: { clientOptions: {} },
    event: { data: { beforeSlug, slug } },
  } as Parameters<typeof handler>[0];

  await handler(envelope);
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
  create: {
    _type: "redirect",
    status: "active",
    source: { current: from },
    destination: { current: to },
    permanent: "true",
  },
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
      [
        { patch: { id: "r-a", set: { "destination.current": "/c" } } },
        created("/b", "/c"),
      ],
    ]);
  });

  it("leaves inactive redirects alone", async () => {
    store.redirects = [{ ...redirect("r-x", "/x", "/b"), status: "inactive" }];

    await rename("/b", "/c");

    expect(store.mutations).toStrictEqual([[created("/b", "/c")]]);
  });

  it("writes nothing when the reverse redirect exists", async () => {
    store.redirects = [redirect("r-c", "/c", "/b")];

    await rename("/b", "/c");

    expect(store.mutations).toStrictEqual([]);
  });

  it("throws when the write fails, instead of swallowing it", async () => {
    store.failWrites = true;

    await expect(rename("/a", "/b")).rejects.toThrow("write rejected");
  });
});
