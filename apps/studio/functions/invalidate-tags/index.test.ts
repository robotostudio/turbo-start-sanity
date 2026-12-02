import { afterEach, describe, expect, it, vi } from "vitest";

const SECRET = "test-secret";
const SITE_URL = "https://example.com";

// The handler reads its env at module load, so each test imports it fresh.
async function loadHandler(env: Record<string, string>) {
  vi.resetModules();
  for (const [key, value] of Object.entries(env)) {
    vi.stubEnv(key, value);
  }
  const { handler } = await import("./index");
  return handler;
}

function invoke(
  handler: Awaited<ReturnType<typeof loadHandler>>,
  done = vi.fn(() => Promise.resolve(new Response(null, { status: 200 })))
) {
  return handler({
    event: { data: { syncTags: ["s1:abc", "s1:def"] } },
    done,
  } as unknown as Parameters<typeof handler>[0]);
}

describe("invalidate-tags", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("throws when NEXT_PUBLIC_SITE_URL is missing", async () => {
    const handler = await loadHandler({
      NEXT_PUBLIC_SITE_URL: "",
      SANITY_REVALIDATE_SECRET: SECRET,
    });

    await expect(invoke(handler)).rejects.toThrow("NEXT_PUBLIC_SITE_URL");
  });

  it("throws when SANITY_REVALIDATE_SECRET is missing", async () => {
    const handler = await loadHandler({
      NEXT_PUBLIC_SITE_URL: SITE_URL,
      SANITY_REVALIDATE_SECRET: "",
    });

    await expect(invoke(handler)).rejects.toThrow("SANITY_REVALIDATE_SECRET");
  });

  it("posts the tags with the secret as a bearer token, then acks", async () => {
    const fetchMock = vi.fn(() =>
      Promise.resolve(new Response(null, { status: 200 }))
    );
    vi.stubGlobal("fetch", fetchMock);
    const done = vi.fn(() =>
      Promise.resolve(new Response(null, { status: 200 }))
    );
    const handler = await loadHandler({
      NEXT_PUBLIC_SITE_URL: SITE_URL,
      SANITY_REVALIDATE_SECRET: SECRET,
    });

    await invoke(handler, done);

    expect(fetchMock).toHaveBeenCalledWith(
      `${SITE_URL}/api/revalidate-sync-tags`,
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          Authorization: `Bearer ${SECRET}`,
        }),
        body: JSON.stringify({ syncTags: ["s1:abc", "s1:def"] }),
        // Never follow a redirect with the Bearer secret attached.
        redirect: "error",
      })
    );
    expect(done).toHaveBeenCalledWith(["s1:abc", "s1:def"]);
  });

  it("throws without acking when the webhook fails, so Sanity retries", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(new Response(null, { status: 401 })))
    );
    const done = vi.fn();
    const handler = await loadHandler({
      NEXT_PUBLIC_SITE_URL: SITE_URL,
      SANITY_REVALIDATE_SECRET: SECRET,
    });

    await expect(invoke(handler, done)).rejects.toThrow("HTTP 401");
    expect(done).not.toHaveBeenCalled();
  });
});
