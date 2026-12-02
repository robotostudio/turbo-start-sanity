import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

/** The env key the route reads; each test sets or clears it. */
interface RevalidateEnv {
  SANITY_REVALIDATE_SECRET?: string;
}

const env: RevalidateEnv = {};

const revalidateTag =
  vi.fn<(tag: string, profile: string | { expire?: number }) => undefined>();

// oxlint-disable-next-line roboto/no-module-mocking, vitest/prefer-import-in-mock -- the route reads @workspace/env/server directly; a one-key env fails the typed form
vi.mock("@workspace/env/server", () => ({ env }));

// oxlint-disable-next-line roboto/no-module-mocking -- the route imports next/cache directly; no seam to inject
vi.mock(import("next/cache"), () => ({ revalidateTag }));

const { POST } = await import("./route");

const SECRET = "s3cret-value";

/** A raw request body, or a JSON one the test serializes. */
type RevalidateBody =
  | string
  | null
  | { syncTags?: string | (string | number)[] };

async function post(body: RevalidateBody, authorization?: string) {
  return POST(
    new NextRequest("http://localhost:3000/api/revalidate-sync-tags", {
      method: "POST",
      // oxlint-disable-next-line roboto/no-long-missing-check -- "" is a real case: it sends an empty Authorization header, unlike no header at all
      headers: authorization === undefined ? undefined : { authorization },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

describe("the /api/revalidate-sync-tags POST handler", () => {
  beforeEach(() => {
    env.SANITY_REVALIDATE_SECRET = SECRET;
    revalidateTag.mockReset();
  });

  it("revalidates each sync tag under the sanity: prefix with no stale window", async () => {
    const res = await post({ syncTags: ["a1", "b2"] }, `Bearer ${SECRET}`);

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toStrictEqual({
      revalidated: true,
      syncTags: ["a1", "b2"],
    });
    expect(revalidateTag.mock.calls).toStrictEqual([
      ["sanity:a1", { expire: 0 }],
      ["sanity:b2", { expire: 0 }],
    ]);
  });

  it.each([
    ["no header", undefined],
    ["a wrong secret", "Bearer wrong-value!"],
    ["a secret of another length", `Bearer ${SECRET}x`],
    ["a prefix of the secret", `Bearer ${SECRET.slice(0, -1)}`],
    // Headers trims the trailing space, so the route reads the secret "Bearer".
    ["a bare Bearer with no token", "Bearer "],
    // An empty header is the one value that leaves the route an empty secret.
    // Belt and braces: the length check would refuse it too, and env forbids
    // an empty configured secret.
    ["an empty authorization header", ""],
  ])("rejects %s with 401", async (_case, authorization) => {
    const res = await post({ syncTags: ["a1"] }, authorization);

    expect(res.status).toBe(401);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("fails closed when the secret is not configured", async () => {
    env.SANITY_REVALIDATE_SECRET = undefined;
    const res = await post({ syncTags: ["a1"] }, "Bearer anything");

    expect(res.status).toBe(401);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it.each([
    ["invalid JSON", "{not json"],
    ["a null body", null],
    ["no syncTags", {}],
    ["syncTags that is not an array", { syncTags: "a1" }],
    ["an empty syncTags", { syncTags: [] }],
    ["a non-string tag", { syncTags: ["a1", 2] }],
    ["more than 1000 tags", { syncTags: Array.from({ length: 1001 }, String) }],
  ])("rejects %s with 400", async (_case, body) => {
    const res = await post(body, `Bearer ${SECRET}`);

    expect(res.status).toBe(400);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("accepts exactly 1000 tags", async () => {
    const syncTags = Array.from({ length: 1000 }, String);
    const res = await post({ syncTags }, `Bearer ${SECRET}`);

    expect(res.status).toBe(200);
    expect(revalidateTag).toHaveBeenCalledTimes(1000);
  });
});
