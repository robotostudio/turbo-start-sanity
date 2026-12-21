import { beforeEach, describe, expect, it, vi } from "vitest";

const enableGet = vi.fn<(request: Request) => Promise<Response>>();

const connection = vi.fn<() => Promise<void>>();

vi.mock(import("next/server"), () => ({ connection }));

// oxlint-disable-next-line vitest/prefer-import-in-mock -- a stub of the generic defineEnableDraftMode fails the typed form
vi.mock("next-sanity/draft-mode", () => ({
  defineEnableDraftMode: () => ({ GET: enableGet }),
}));

// oxlint-disable-next-line vitest/prefer-import-in-mock -- live.ts calls defineLive at import, with no seam to inject
vi.mock("next-sanity/live", () => ({
  defineLive: () => ({
    sanityFetch: vi.fn<() => void>(),
    SanityLive: () => null,
  }),
  resolvePerspectiveFromCookies: vi.fn<() => Promise<string>>(),
}));

// oxlint-disable-next-line vitest/prefer-import-in-mock -- the route only calls withConfig on it
vi.mock("@workspace/sanity/client", () => ({
  client: { withConfig: () => ({}) },
}));

const request = new Request(
  "http://localhost:3000/api/presentation-draft?sanity-preview-secret=x",
);

async function routeWithToken(token: string) {
  vi.resetModules();
  // oxlint-disable-next-line vitest/prefer-import-in-mock -- the route reads one key; a one-key env fails the typed form
  vi.doMock("@workspace/env/server", () => ({
    env: { SANITY_API_READ_TOKEN: token },
  }));

  const { GET } = await import("./route");

  return GET;
}

describe("GET /api/presentation-draft", () => {
  beforeEach(() => {
    enableGet.mockReset();
    connection.mockReset();
    enableGet.mockResolvedValue(new Response(null, { status: 307 }));
  });

  it("answers 503 when the read token is a placeholder", async () => {
    const GET = await routeWithToken("placeholder");
    const response = await GET(request);

    expect(response.status).toBe(503);
    await expect(response.text()).resolves.toContain("SANITY_API_READ_TOKEN");
    expect(enableGet).not.toHaveBeenCalled();
    // Dynamic even on the 503 path, so a placeholder build is not baked in.
    expect(connection).toHaveBeenCalledOnce();
  });

  it("enables draft mode with a real token", async () => {
    const GET = await routeWithToken("skRealToken");
    const response = await GET(request);

    expect(response.status).toBe(307);
    expect(enableGet).toHaveBeenCalledWith(request);
  });
});
