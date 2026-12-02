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

async function writeRedirect(
  client: SanityClient,
  beforeSlug: string,
  slug: string,
): Promise<void> {
  // Repoint redirects that land on the old slug, so /a -> /b followed by a
  // rename of /b to /c leaves /a -> /c, not a two-hop chain. The handler's
  // loop check already returned if one of them starts at the new slug.
  const chained = await client.fetch<string[]>(
    `*[_type == "redirect" && status == "active" && destination.current == $beforeSlug]._id`,
    { beforeSlug },
  );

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

  // One transaction, so /a is never repointed without the /b redirect. No
  // catch: a failed write errors the invocation and shows in the Function logs.
  await client.mutate([
    ...chained.map((id) => ({
      patch: { id, set: { "destination.current": slug } },
    })),
    { create: redirect },
  ]);
  logger.info(
    `Redirect from ${beforeSlug} to ${slug} created, ${chained.length} repointed`,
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

    const existingRedirect = await client.fetch<{ _id: string } | null>(
      `*[_type == "redirect" && source.current == $beforeSlug][0]`,
      { beforeSlug },
    );

    if (existingRedirect) {
      logger.info(`Redirect already exists for source ${beforeSlug}`);

      return;
    }

    // A reverse redirect would bounce the two slugs forever.
    const loopRedirect = await client.fetch<{ _id: string } | null>(
      `*[_type == "redirect" && source.current == $slug && destination.current == $beforeSlug][0]`,
      { slug, beforeSlug },
    );

    if (loopRedirect) {
      logger.warn("Redirect loop detected");

      return;
    }

    await writeRedirect(client, beforeSlug, slug);
  },
);
