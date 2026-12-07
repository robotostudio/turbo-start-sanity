import { createClient } from "@sanity/client";
import type { SanityClient } from "@sanity/client";
import { documentEventHandler } from "@sanity/functions";
import { DEFAULT_SANITY_API_VERSION } from "@workspace/env/constants";
import { Logger } from "@workspace/logger";

const logger = new Logger("AutoRedirect");

/** The blueprint's projection: the slug before and after the publish. */
interface SlugChange {
  beforeSlug: string | null;
  slug: string | null;
}

// A whole-path allowlist of unreserved URL characters, segments joined by a
// single "/". Anything else can do harm as a redirect source or destination:
// "//evil.com" or a backslash is an open redirect, and ":x", "(.*)", "*",
// "+" or "?" turn a source into a path-to-regexp pattern in next.config.ts
// that catches other pages. Dot-only segments ("/..") and a trailing slash
// are refused too. Every slug the Studio's validator accepts ([a-z0-9-]
// segments, no trailing slash) passes. Each repeat starts with "/", so the
// regex cannot backtrack exponentially.
const SEGMENT = String.raw`(?!\.+(?:/|$))[A-Za-z0-9._~-]+`;

const SITE_PATH = new RegExp(`^(?:/${SEGMENT})+$`, "u");

// Routes the web app owns, which a redirect must never shadow. Keep in step
// with apps/web/src/app (plus /_next, public/ files, and the ".md" URLs that
// src/proxy.ts serves as Markdown). /blog/<post> stays open: blog posts live
// there, and their renames are what this Function redirects.
const RESERVED = [
  /^\/(?:api|_next)(?:\/|$)/u,
  /^\/(?:blog|robots\.txt|sitemap\.xml|llms\.txt|favicon\.ico|favicon\.svg)$/u,
  /\.md$/u,
];

const isReserved = (path: string) => RESERVED.some((re) => re.test(path));

const NOT_RELEASE_VERSION = '!(_id in path("versions.**"))';

/** Whether both slugs are plain site paths a redirect may use. */
function isRedirectablePair(beforeSlug: string, slug: string): boolean {
  return (
    SITE_PATH.test(slug) &&
    SITE_PATH.test(beforeSlug) &&
    !isReserved(slug) &&
    !isReserved(beforeSlug)
  );
}

/**
 * Redirects away from the new slug. The new slug is live again, so a redirect
 * away from it (a rename back, or /c -> /b before /b is renamed to /c) would
 * hide the page: deactivate it. This query and the repoint below read drafts
 * too (raw perspective), so a draft redirect is fixed before it is published.
 * Release versions are left to the editor: a scheduled release locks them,
 * and patching one would fail the whole transaction.
 */
async function staleRedirectIds(
  client: SanityClient,
  slug: string,
): Promise<string[]> {
  return client.fetch<string[]>(
    `*[_type == "redirect" && status == "active" && source.current == $slug && ${NOT_RELEASE_VERSION}]._id`,
    { slug },
    { perspective: "raw" },
  );
}

/**
 * The inactive redirect from the old slug to turn back on, with its draft.
 * The Studio allows one redirect per source, active or not, and compares
 * sources without case, so turn an inactive one from the old slug back on
 * rather than add a second. Only a published one: a draft alone is not a
 * redirect yet. Its draft is turned on too, or publishing it would switch
 * the redirect off again; release versions stay the editor's call.
 */
async function reusableRedirectIds(
  client: SanityClient,
  beforeSlug: string,
): Promise<string[]> {
  const inactiveIds = await client.fetch<string[]>(
    `*[_type == "redirect" && status != "active" && lower(source.current) == lower($beforeSlug) && ${NOT_RELEASE_VERSION}]._id`,
    { beforeSlug },
    { perspective: "raw" },
  );

  const reuse = inactiveIds.find((id) => !id.startsWith("drafts."));

  return reuse
    ? [reuse, `drafts.${reuse}`].filter((id) => inactiveIds.includes(id))
    : [];
}

async function writeRedirect(
  client: SanityClient,
  {
    beforeSlug,
    slug,
    stale,
  }: { beforeSlug: string; slug: string; stale: string[] },
): Promise<void> {
  // Repoint redirects that land on the old slug, so /a -> /b followed by a
  // rename of /b to /c leaves /a -> /c, not a two-hop chain. Those starting
  // at the new slug are deactivated instead, never made to loop.
  const chained = await client.fetch<string[]>(
    `*[_type == "redirect" && status == "active" && destination.current == $beforeSlug && source.current != $slug && ${NOT_RELEASE_VERSION}]._id`,
    { beforeSlug, slug },
    { perspective: "raw" },
  );

  const reuseIds = await reusableRedirectIds(client, beforeSlug);

  const redirect = {
    _type: "redirect",
    status: "active",
    source: {
      current: beforeSlug,
    },
    destination: {
      current: slug,
    },
    permanent: "true",
  };

  const reactivate = reuseIds.map((id) => ({
    patch: {
      id,
      set: {
        status: "active",
        "destination.current": slug,
        permanent: "true",
      },
    },
  }));

  // One transaction, so no redirect changes without the /b redirect. No
  // catch: a failed write errors the invocation and shows in the Function logs.
  await client.mutate([
    ...stale.map((id) => ({ patch: { id, set: { status: "inactive" } } })),
    ...chained.map((id) => ({
      patch: { id, set: { "destination.current": slug } },
    })),
    ...(reactivate.length > 0 ? reactivate : [{ create: redirect }]),
  ]);

  logger.info(
    `Redirect from ${beforeSlug} to ${slug} ${reactivate.length > 0 ? "reactivated" : "created"}, ${chained.length} repointed, ${stale.length} deactivated`,
  );
}

export const handler = documentEventHandler<SlugChange>(
  async ({ context, event }) => {
    const client = createClient({
      ...context.clientOptions,
      useCdn: false,
      apiVersion: DEFAULT_SANITY_API_VERSION,
    });

    const { beforeSlug, slug } = event.data;

    if (!(slug && beforeSlug)) {
      logger.info("No slug or beforeSlug provided");

      return;
    }

    if (slug === beforeSlug) {
      logger.info("Slug did not change");

      return;
    }

    // The Function writes with a robot token, so the Studio's slug validation
    // never runs on these redirects: write only plain site paths.
    if (!isRedirectablePair(beforeSlug, slug)) {
      logger.warn("Slug is not a site path, no redirect written");

      return;
    }

    const stale = await staleRedirectIds(client, slug);

    // Published only, on purpose: a draft from the old slug is not live yet.
    const existingRedirect = await client.fetch<{ _id: string } | null>(
      `*[_type == "redirect" && status == "active" && lower(source.current) == lower($beforeSlug)][0]`,
      { beforeSlug },
    );

    if (existingRedirect) {
      logger.info(`Redirect already exists for source ${beforeSlug}`);

      if (stale.length > 0) {
        await client.mutate(
          stale.map((id) => ({ patch: { id, set: { status: "inactive" } } })),
        );
      }

      return;
    }

    await writeRedirect(client, { beforeSlug, slug, stale });
  },
);
