import { test as base, expect } from "@playwright/test";
import type {
  APIRequestContext,
  BrowserContext,
  Locator,
  Page,
} from "@playwright/test";
import { createClient } from "@sanity/client";
import type { SanityDocument } from "@sanity/client";
import { DEFAULT_SANITY_API_VERSION } from "@workspace/env/constants";

import { handleErrors } from "@/utils";

/**
 * Shared by every spec that drives the Studio's Presentation tool against the
 * site. Importing `test` from here gives a logged-in Studio context, a write
 * client, a run-scoped id prefix, and dataset cleanup around the worker.
 */

export const STUDIO_URL = "http://localhost:3333";

/** How long a live update may take to reach an open tab. */
export const LIVE_TIMEOUT = 10_000;

/** How long a write may take to land in the dataset — the API has been seen taking 18s on a single mutation. */
export const SYNC_TIMEOUT = 30_000;

const projectId = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID;

const dataset = process.env.NEXT_PUBLIC_SANITY_DATASET;

// One Editor-role token is both the Studio session and the write client;
// `SANITY_API_WRITE_TOKEN` already has that role, so a local run needs no setup.
const token =
  process.env.SANITY_E2E_SESSION_TOKEN || process.env.SANITY_API_WRITE_TOKEN;

if (!(projectId && dataset && token)) {
  throw new Error(
    "Presentation e2e needs NEXT_PUBLIC_SANITY_PROJECT_ID, NEXT_PUBLIC_SANITY_DATASET and SANITY_E2E_SESSION_TOKEN (or SANITY_API_WRITE_TOKEN)",
  );
}

export const client = createClient({
  projectId,
  dataset,
  apiVersion:
    process.env.NEXT_PUBLIC_SANITY_API_VERSION || DEFAULT_SANITY_API_VERSION,
  token,
  useCdn: false,
  perspective: "raw",
});

/** For reads that must not see drafts or versions. `client` is `raw`. */
export const PUBLISHED = { perspective: "published" } as const;

// Two PRs can run at once against the same dataset, so every id and slug a
// run creates carries its own prefix and cleanup only ever touches that prefix.
// The exception is presentation-singletons.spec.ts, which edits the real
// navbar/footer/settings — those cannot be prefixed, so that file is not safe
// to run concurrently with another run.
export const runId = process.env.GITHUB_RUN_ID
  ? [
      process.env.GITHUB_RUN_ID,
      process.env.GITHUB_RUN_ATTEMPT || "1",
      process.env.GITHUB_JOB || "0",
    ].join("-")
  : `${Date.now()}`;

// The worker index, not just the run: a retry runs in a fresh worker whose
// fixture already deleted the previous worker's documents, and reopening an id
// Sanity now treats as deleted gives a read-only form that `fill` can never
// satisfy.
export const prefix = `e2e-${runId}-w${process.env.TEST_WORKER_INDEX || 0}-`;

/**
 * Where presentation-singletons.spec.ts parks its rescue copy of navbar/footer/
 * settings, so a run that dies mid-edit can be undone by the next one. Exempt
 * from the stale sweep below — sweeping it is deleting the only way back.
 */
export const SINGLETON_SNAPSHOT_ID = "e2e-singleton-snapshot";

// Documents this run owns: prefixed ids, and any `redirect` the auto-redirect
// Sanity Function created for one of its slugs.
const inPrefix = `(string::startsWith(_id, $prefix) || string::startsWith(_id, "drafts." + $prefix) || _id match ("versions.*." + $prefix + "*") || (_type == "redirect" && (string::startsWith(source.current, "/" + $prefix) || string::startsWith(source.current, "/blog/" + $prefix))))`;

const isStale = `(_id != "${SINGLETON_SNAPSHOT_ID}" && (string::startsWith(_id, "e2e-") || string::startsWith(_id, "drafts.e2e-") || _id match "versions.*.e2e-*" || (_type == "redirect" && (string::startsWith(source.current, "/e2e-") || string::startsWith(source.current, "/blog/e2e-")))) && dateTime(_createdAt) < dateTime(now()) - 3600)`;

/** Delete every document this run created, drafts included. */
export const deleteOwn = async (): Promise<SanityDocument> =>
  client.delete({ query: `*[${inPrefix}]`, params: { prefix } });

// A release is a `_.releases.*` system document — invisible to `*[...]`, so the
// sweep above cannot reach one, and a workspace holds a limited number. The
// app's pinned API version predates the Releases actions, hence its own client.
export const releaseClient = client.withConfig({ apiVersion: "vX" });

export interface ReleaseRef {
  name: string;
  state: string;
}

/**
 * `delete` rejects an active release and `archive` rejects an inactive one, so
 * the archive is best effort and the delete is the failure worth reporting.
 */
export const deleteRelease = async ({
  name,
  state,
}: ReleaseRef): Promise<void> => {
  if (state === "active") {
    await handleErrors(releaseClient.releases.archive({ releaseId: name }));
  }

  await releaseClient.releases.delete({ releaseId: name });
};

// The same hour as the document sweep: a `versions.*` document is never older
// than its release, so any version the sweep reaches belongs to a release
// already deleted. A wider window strands versions an active release owns, and
// the delete transaction fails.
const RELEASE_MAX_AGE_SECONDS = 3600;

/**
 * Covers a run killed before its own `afterAll` ran. Best effort: a failing
 * Releases API must not break specs that never touch one, and the next run
 * sweeps again.
 */
const sweepStaleReleases = async () => {
  try {
    const stale = await releaseClient.fetch<ReleaseRef[]>(
      `releases::all()[string::startsWith(metadata.title, "e2e-") && dateTime(_createdAt) < dateTime(now()) - ${RELEASE_MAX_AGE_SECONDS}]{name, state}`,
    );

    await Promise.allSettled(
      stale.map(async (release) => deleteRelease(release)),
    );
  } catch {
    // Best effort: the next run sweeps again.
  }
};

/**
 * Type into a Studio field and make sure the value stuck. A form pane
 * re-mounts as the document loads, which detaches the input mid-`fill` and
 * silently drops the keystrokes — the autosave then never fires.
 */
export const fillStable = async (
  field: Locator,
  value: string,
): Promise<void> => {
  await expect(field).toBeVisible({ timeout: 90_000 });
  await expect(async () => {
    // Bounded: an uneditable field would otherwise hold the default forever and
    // `toPass` would report a bare timeout with no call log.
    await field.fill(value, { timeout: 5000 });
    await expect(field).toHaveValue(value, { timeout: 1000 });
  }).toPass({ timeout: 30_000 });
};

/**
 * `expect.poll` calls its predicate outside the retry's try/catch, so a
 * rejection ends the poll instead of being retried. Anything that talks to the
 * network goes through here.
 */
export const soft =
  <T>(fn: () => Promise<T>) =>
  // oxlint-disable-next-line react/function-component-definition -- not a component: an async poll predicate whose failure sentinel is null
  async (): Promise<T | null> => {
    // Branch on the error slot, never on the value: `client.getDocument`
    // resolves `undefined` for a document that is gone, and `?? null` would
    // turn that success into the failure sentinel.
    const [value, error] = await handleErrors(fn());

    // oxlint-disable-next-line roboto/no-long-missing-check -- an Error with an empty message is still a failure: "" in the error slot must not read as success
    return error === undefined ? value : null;
  };

/**
 * `() => body` for `expect.poll`, guarded on 200 — an error body contains none
 * of the strings a `not.toContain` looks for, so it satisfies them all.
 */
export const html = (
  request: APIRequestContext,
  path: string,
): (() => Promise<string | null>) =>
  soft(async () => {
    const response = await request.get(path);
    expect(response.status(), path).toBe(200);

    return response.text();
  });

/**
 * Bridge the gap between a publish and the surface the site reads.
 *
 * A publish lands in the origin API, but `defineLive` reads published content
 * through Sanity's API CDN, which trails it — so the first live event can cache
 * pre-publish content, which the cacheLife profile's one-year `revalidate` then
 * pins. A deployed site recovers through the retrying invalidate-tags Function;
 * a local or CI run has none, so emit a second event here.
 */
export const settle = async (id: string, expected: string): Promise<void> => {
  // A GROQ fetch, not `getDocument`: the CDN caches `/query` and `/doc`
  // separately, and `/query` is the endpoint the site reads.
  const cdn = client.withConfig({ useCdn: true });
  await expect
    .poll(
      soft(async () =>
        JSON.stringify(await cdn.fetch("*[_id == $id][0]", { id })),
      ),
      {
        timeout: SYNC_TIMEOUT,
      },
    )
    .toContain(expected);
  // Unsetting a missing field bumps `_rev` — a second event, no content change.
  await client.patch(id).unset(["_e2eSettle"]).commit();
};

/** `() => status` for `expect.poll`; `request` carries no cookies, so this is an anonymous visitor. */
export const status =
  (request: APIRequestContext, path: string): (() => Promise<number>) =>
  async () => {
    const [response] = await handleErrors(request.get(path));

    return response?.status() ?? 0;
  };

/** A Page, or a Frame that may not exist. */
export type Stampable = Pick<Page, "evaluate"> | null;

/** Mark a tab; a reload wipes the mark, so a navigation is detectable. */
export const stamp = (target: Stampable): Promise<void> | undefined =>
  target?.evaluate(() => {
    Object.assign(globalThis, { __e2e: true });
  });

export const expectStamped = async (target: Stampable): Promise<void> =>
  expect(
    await target?.evaluate(() => "__e2e" in globalThis),
    "page navigated instead of updating live",
  ).toBe(true);

/**
 * A tab with <SanityLive> already subscribed. `goto` resolves before the
 * EventSource opens, and a publish landing in that gap never reaches the tab.
 */
export const openListening = async (
  context: BrowserContext,
  path: string,
): Promise<Page> => {
  const tab = await context.newPage();

  // Best effort: a request that never comes still hands back the tab.
  const live = handleErrors(
    tab.waitForRequest(
      (request) => request.url().includes("/data/live/events/"),
      {
        timeout: 15_000,
      },
    ),
  );

  await tab.goto(path);
  await live;

  return tab;
};

export const test = base.extend<object, { e2eDataset: undefined }>({
  // Sanity's own Studio suite logs in this way: a token in localStorage is a
  // session (`getStorageStateForProjectId` in @sanity/test). No cookies, so
  // the `request` fixture built from the same state is still anonymous.
  storageState: {
    cookies: [],
    origins: [
      {
        origin: STUDIO_URL,
        localStorage: [
          {
            name: `__studio_auth_token_${projectId}`,
            value: JSON.stringify({ token, time: new Date().toISOString() }),
          },
        ],
      },
    ],
  },
  e2eDataset: [
    // Playwright reads the destructured names to work out fixture dependencies,
    // so an empty pattern is how a fixture declares it depends on nothing.
    // oxlint-disable-next-line eslint/no-empty-pattern -- Playwright requires a destructuring pattern as the first parameter
    async ({}, use) => {
      // All three, not merely one: presentation-singletons.spec.ts needs every
      // singleton published, and a half-seeded dataset otherwise fails deep in
      // that spec on whichever one is missing.
      const seeded = await client.fetch<number>(
        `count(*[_id in ["navbar", "footer", "settings"]])`,
      );

      if (seeded < 3) {
        throw new Error(
          `Sanity dataset "${dataset}" has no published navbar/footer/settings. Seed it from your content dataset: cd apps/studio && npx sanity dataset copy <source> ${dataset}`,
        );
      }

      // Own prefix (a re-run of the same run id) plus whatever a run that died
      // mid-way left behind more than an hour ago. Concurrent runs keep theirs.
      // Releases first: a stale release still owns its `versions.*` documents,
      // and the document sweep below cannot delete those while it is active.
      await sweepStaleReleases();
      await client.delete({
        query: `*[${inPrefix} || ${isStale}]`,
        params: { prefix },
      });
      await use(undefined);
      await deleteOwn();
    },
    { scope: "worker", auto: true },
  ],
});

/**
 * `test.skip` for a fixture or setting this run lacks, except under CI: there
 * a skip shrinks coverage and still goes green, so the test fails instead and
 * names what is missing.
 */
export const skipUnlessCI = (missing: boolean, reason: string): void => {
  if (process.env.CI) {
    expect(missing, `CI must provide this: ${reason}`).toBe(false);
  }

  test.skip(missing, reason);
};

// Every visitor context holds an open SanityLive connection. A test that fails
// before its own `close()` leaks one, and enough of them stop live events
// reaching later files — which looks exactly like a broken cache. The context
// Playwright made for the `page` fixture is first and is left to Playwright.
test.afterEach(async ({ browser, page }) => {
  const own = page.context();
  await Promise.all(
    browser
      .contexts()
      .filter((context) => context !== own)
      .map(async (context) => context.close()),
  );
});

export { expect } from "@playwright/test";
