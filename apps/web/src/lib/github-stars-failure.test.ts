import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// An error thrown inside a "use cache" scope fails `next build` even when the
// caller catches it, so these pin that the scope settles every outcome itself
// and picks its cache lifetime from the result.
const cacheLife = vi.fn();
vi.mock("next/cache", () => ({ cacheLife, cacheTag: () => {} }));

const serverEnv: { GITHUB_TOKEN?: string } = {};
vi.mock("@workspace/env/server", () => ({ env: serverEnv }));

const { getGithubStars } = await import("./github-stars");

const fetchMock = vi.fn();
const SUCCESS_LIFE = { revalidate: 3600, expire: 86_400 };
const FAILURE_LIFE = { revalidate: 60, expire: 300 };

function sentHeaders() {
  const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
  return new Headers(init.headers);
}

describe("getGithubStars when GitHub fails", () => {
  beforeEach(() => {
    cacheLife.mockReset();
    fetchMock.mockReset();
    serverEnv.GITHUB_TOKEN = undefined;
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  // Each case uses its own repo: counts are memoised per repo for the module.
  it.each([
    [
      "a 403 rate limit",
      "fail/forbidden",
      () => new Response("{}", { status: 403 }),
    ],
    ["a missing count", "fail/no-count", () => Response.json({})],
    ["a non-JSON body", "fail/html", () => new Response("<html>")],
  ])("caches %s for a minute and returns null", async (_, repo, respond) => {
    fetchMock.mockResolvedValue(respond());

    expect(await getGithubStars(`https://github.com/${repo}`)).toBeNull();
    expect(cacheLife.mock.calls).toEqual([[FAILURE_LIFE]]);
  });

  it("caches a network error or timeout for a minute and returns null", async () => {
    fetchMock.mockRejectedValue(new DOMException("timed out", "TimeoutError"));

    expect(await getGithubStars("https://github.com/fail/timeout")).toBeNull();
    expect(cacheLife.mock.calls).toEqual([[FAILURE_LIFE]]);
  });

  it("caches a count for an hour", async () => {
    fetchMock.mockResolvedValue(Response.json({ stargazers_count: 7 }));

    expect(await getGithubStars("https://github.com/ok/count")).toBe(7);
    expect(cacheLife.mock.calls).toEqual([[SUCCESS_LIFE]]);
  });

  it("keeps the last known count when a later fetch fails", async () => {
    const now = vi.spyOn(performance, "now").mockReturnValue(0);
    fetchMock.mockResolvedValueOnce(Response.json({ stargazers_count: 9 }));
    expect(await getGithubStars("https://github.com/ok/stale")).toBe(9);

    now.mockReturnValue(SUCCESS_LIFE.revalidate * 1000 + 1);
    fetchMock.mockResolvedValueOnce(new Response("{}", { status: 403 }));
    expect(await getGithubStars("https://github.com/ok/stale")).toBe(9);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("sends no Authorization header without GITHUB_TOKEN", async () => {
    fetchMock.mockResolvedValue(Response.json({ stargazers_count: 1 }));

    await getGithubStars("https://github.com/auth/none");
    expect(sentHeaders().has("authorization")).toBe(false);
  });

  it("sends GITHUB_TOKEN as a bearer token when set", async () => {
    serverEnv.GITHUB_TOKEN = "test-token";
    fetchMock.mockResolvedValue(Response.json({ stargazers_count: 1 }));

    await getGithubStars("https://github.com/auth/token");
    expect(sentHeaders().get("authorization")).toBe("Bearer test-token");
  });
});
