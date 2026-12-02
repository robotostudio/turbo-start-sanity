import { createClient } from "@sanity/client";
import { documentEventHandler } from "@sanity/functions";
import { DEFAULT_SANITY_API_VERSION } from "@workspace/env/constants";
import { Logger } from "@workspace/logger";

const logger = new Logger("AutoRedirect");

export const handler = documentEventHandler(async ({ context, event }) => {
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
  const existingRedirect = await client.fetch(
    `*[_type == "redirect" && source.current == $beforeSlug][0]`,
    { beforeSlug }
  );
  if (existingRedirect) {
    logger.info(`Redirect already exists for source ${beforeSlug}`);
    return;
  }
  // A reverse redirect would bounce the two slugs forever.
  const loopRedirect = await client.fetch(
    `*[_type == "redirect" && source.current == $slug && destination.current == $beforeSlug][0]`,
    { slug, beforeSlug }
  );
  if (loopRedirect) {
    logger.warn("Redirect loop detected");
    return;
  }
  // Repoint redirects that land on the old slug, so /a -> /b followed by a
  // rename of /b to /c leaves /a -> /c, not a two-hop chain.
  const chained: string[] = await client.fetch(
    `*[_type == "redirect" && status == "active" && destination.current == $beforeSlug && source.current != $slug]._id`,
    { beforeSlug, slug }
  );
  if (chained.length > 0) {
    await client.mutate(
      chained.map((id) => ({
        patch: { id, set: { "destination.current": slug } },
      }))
    );
    logger.info(`Repointed ${chained.length} redirect(s) to ${slug}`);
  }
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

  try {
    const res = await client.create(redirect);
    logger.info(
      `Redirect from ${beforeSlug} to ${slug} was created`,
      JSON.stringify(res)
    );
  } catch (error) {
    logger.error("Failed to create redirect", error);
  }
});
