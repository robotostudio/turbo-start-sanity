import { Logger } from "@workspace/logger";
import { cacheLife, cacheTag } from "next/cache";

const REVALIDATE_SECONDS = 3600;

const SUCCESS_CACHE_LIFE = { revalidate: REVALIDATE_SECONDS, expire: 86_400 };

// An `expire` under 5 minutes would make the entry a dynamic hole at prerender.
const FAILURE_CACHE_LIFE = { revalidate: 60, expire: 300 };

const REQUEST_TIMEOUT_MS = 3000;

const MEMO_TTL_MS = REVALIDATE_SECONDS * 1000;

// Owner/repo: word chars, dots, dashes only — no slashes can escape /repos/ (SSRF guard).
const SEGMENT = /^[\w.-]+$/u;

const logger = new Logger("GithubStars");

const lastKnownStars = new Map<string, { stars: number; staleAt: number }>();

function parseRepo(gitHubUrl: string): string | null {
  try {
    const { hostname, pathname } = new URL(gitHubUrl);

    if (hostname !== "github.com" && hostname !== "www.github.com") {
      return null;
    }

    const [owner, name] = pathname.split("/").filter(Boolean);
    const repo = name?.replace(/\.git$/u, "");

    if (!(owner && repo && SEGMENT.test(owner) && SEGMENT.test(repo))) {
      return null;
    }

    return `${owner}/${repo}`;
  } catch {
    return null;
  }
}

// Own cache scope (separate from the navbar), bustable via the "github-stars"
// tag. It never throws: Next fails the prerender, and so `next build`, on an
// error thrown inside a "use cache" scope even when the caller catches it. A
// failure is cached for a minute instead of an hour, so the next request soon
// retries rather than pinning `null`. A build that hits a failure passes that
// minute on to every route the navbar renders in, until a fetch succeeds.
async function fetchGithubStars(repo: string): Promise<number | null> {
  "use cache";
  cacheTag("github-stars");

  const stars = await requestGithubStars(repo);
  // oxlint-disable-next-line roboto/no-long-missing-check -- 0 stars is a real count; only null means the request failed
  cacheLife(stars === null ? FAILURE_CACHE_LIFE : SUCCESS_CACHE_LIFE);

  return stars;
}

/** The one field read off GitHub's repo response. */
interface RepoStars {
  stargazers_count: number;
}

/** The parser for GitHub's response body, which arrives untyped. */
function hasStarCount(body: unknown): body is RepoStars {
  return (
    body instanceof Object &&
    "stargazers_count" in body &&
    // oxlint-disable-next-line roboto/no-runtime-typeof -- this guard is the parser at the GitHub response boundary
    typeof body.stargazers_count === "number"
  );
}

async function requestGithubStars(repo: string): Promise<number | null> {
  try {
    const response = await fetch(`https://api.github.com/repos/${repo}`, {
      headers: { Accept: "application/vnd.github+json" },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    // Never log the body: only the repo and the status or error name.
    if (!response.ok) {
      logger.warn("request failed", { repo, status: response.status });

      return null;
    }

    const body: unknown = await response.json();

    if (!hasStarCount(body)) {
      logger.warn("response has no stargazers_count", { repo });

      return null;
    }

    return body.stargazers_count;
  } catch (error) {
    // Network error, timeout or a body that is not JSON.
    const name = error instanceof Error ? error.name : "UnknownError";
    logger.warn("request threw", { repo, error: name });

    return null;
  }
}

export async function getGithubStars(
  gitHubUrl?: string | null,
): Promise<number | null> {
  const repo = gitHubUrl ? parseRepo(gitHubUrl) : null;

  if (!repo) {
    return null;
  }

  const remembered = lastKnownStars.get(repo);

  if (remembered && performance.now() < remembered.staleAt) {
    return remembered.stars;
  }

  const stars = await fetchGithubStars(repo);

  // oxlint-disable-next-line roboto/no-long-missing-check -- 0 stars is a real count; only null means the request failed
  if (stars === null) {
    // A stale count keeps the link in the bar; `null` removes it entirely.
    return remembered?.stars ?? null;
  }

  lastKnownStars.set(repo, { stars, staleAt: performance.now() + MEMO_TTL_MS });

  return stars;
}
