import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// oxlint-disable-next-line roboto/no-module-mocking -- github-stars.ts imports next/cache directly; no seam to inject
vi.mock(import("next/cache"), () => ({
  cacheLife:
    vi.fn<
      (profile: string | { revalidate?: number; expire?: number }) => void
    >(),
  cacheTag: vi.fn<(...tags: string[]) => void>(),
}));

const { getGithubStars } = await import("./github-stars");

const fetchMock = vi.fn<typeof fetch>();

describe("getGithubStars", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    fetchMock.mockResolvedValue(Response.json({ stargazers_count: 42 }));
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  // Each row uses its own repo: counts are memoised per repo for the module.
  it.each([
    ["https://github.com/acme/site", "acme/site"],
    ["https://www.github.com/acme/www-site/", "acme/www-site"],
    ["https://github.com/acme/git-site.git", "acme/git-site"],
    ["https://github.com/acme/tree-site/tree/main/apps", "acme/tree-site"],
    ["https://github.com/acme/dot.site_1", "acme/dot.site_1"],
  ])("asks the GitHub API about %s as %s", async (url, repo) => {
    await expect(getGithubStars(url)).resolves.toBe(42);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      `https://api.github.com/repos/${repo}`,
    );
  });

  it.each([
    [null],
    [""],
    ["not a url"],
    ["https://gitlab.com/acme/site"],
    ["https://github.com.evil.example/acme/site"],
    ["https://evilgithub.com/acme/site"],
    ["https://gist.github.com/acme/site"],
    ["https://github.com/acme"],
    ["https://github.com/acme/.git"],
    // Encoded slashes and other characters outside [\w.-] could escape /repos/.
    ["https://github.com/acme/site%2F..%2F..%2Fusers"],
    ["https://github.com/ac%20me/site"],
  ])("returns null for %j without calling GitHub", async (url) => {
    await expect(getGithubStars(url)).resolves.toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
