import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// An error thrown inside a "use cache" scope fails `next build` even when the
// caller catches it, so these pin that the scope settles every outcome itself
// and picks its cache lifetime from the result.
const cacheLife =
  vi.fn<(profile: string | { revalidate?: number; expire?: number }) => void>();

// oxlint-disable-next-line roboto/no-module-mocking -- github-stars.ts imports next/cache directly; no seam to inject
vi.mock(import("next/cache"), () => ({
  cacheLife,
  cacheTag: vi.fn<(...tags: string[]) => void>(),
}));

const { getGithubStars } = await import("./github-stars");

const fetchMock = vi.fn<typeof fetch>();

// Stands in for `console.warn`: silences the logger and records its calls.
const warn = vi.fn<typeof console.warn>();

const SUCCESS_LIFE = { revalidate: 3600, expire: 86_400 };

const FAILURE_LIFE = { revalidate: 60, expire: 300 };

describe("getGithubStars when GitHub fails", () => {
  beforeEach(() => {
    cacheLife.mockReset();
    fetchMock.mockReset();
    warn.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "warn").mockImplementation(warn);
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
      // A count in the body: only the status check can reject it.
      () => Response.json({ stargazers_count: 5 }, { status: 403 }),
    ],
    ["a missing count", "fail/no-count", () => Response.json({})],
    ["a non-JSON body", "fail/html", () => new Response("<html>")],
  ])("caches %s for a minute and returns null", async (_, repo, respond) => {
    fetchMock.mockResolvedValue(respond());

    await expect(
      getGithubStars(`https://github.com/${repo}`),
    ).resolves.toBeNull();
    expect(cacheLife.mock.calls).toStrictEqual([[FAILURE_LIFE]]);
  });

  it("caches a network error or timeout for a minute and returns null", async () => {
    fetchMock.mockRejectedValue(new DOMException("timed out", "TimeoutError"));

    await expect(
      getGithubStars("https://github.com/fail/timeout"),
    ).resolves.toBeNull();
    expect(cacheLife.mock.calls).toStrictEqual([[FAILURE_LIFE]]);
  });

  it("logs the repo and status of a failure, never the body", async () => {
    fetchMock.mockResolvedValue(new Response("secret body", { status: 403 }));

    await getGithubStars("https://github.com/fail/logged");

    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining("request failed"),
      {
        repo: "fail/logged",
        status: 403,
      },
    );
    expect(JSON.stringify(warn.mock.calls)).not.toContain("secret body");
  });

  it("logs only the error name when the request throws", async () => {
    fetchMock.mockRejectedValue(new TypeError("secret detail"));

    await getGithubStars("https://github.com/fail/thrown");

    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining("request threw"),
      { repo: "fail/thrown", error: "TypeError" },
    );
  });

  it("caches a count for an hour", async () => {
    fetchMock.mockResolvedValue(Response.json({ stargazers_count: 7 }));

    await expect(getGithubStars("https://github.com/ok/count")).resolves.toBe(
      7,
    );
    expect(cacheLife.mock.calls).toStrictEqual([[SUCCESS_LIFE]]);
  });

  it("keeps the last known count when a later fetch fails", async () => {
    const now = vi.spyOn(performance, "now").mockReturnValue(0);
    fetchMock.mockResolvedValueOnce(Response.json({ stargazers_count: 9 }));

    await expect(getGithubStars("https://github.com/ok/stale")).resolves.toBe(
      9,
    );

    now.mockReturnValue(SUCCESS_LIFE.revalidate * 1000 + 1);
    fetchMock.mockResolvedValueOnce(new Response("{}", { status: 403 }));

    await expect(getGithubStars("https://github.com/ok/stale")).resolves.toBe(
      9,
    );
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(cacheLife.mock.lastCall).toStrictEqual([FAILURE_LIFE]);
  });
});
