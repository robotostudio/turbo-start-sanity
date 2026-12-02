import "dotenv/config";
import {
  defineBlueprint,
  defineDocumentFunction,
  defineSyncTagInvalidateFunction,
} from "@sanity/blueprints";

const projectId = process.env.SANITY_STUDIO_PROJECT_ID;
if (!projectId) {
  throw new Error(
    "SANITY_STUDIO_PROJECT_ID must be set to deploy the blueprint"
  );
}
const dataset = process.env.SANITY_STUDIO_DATASET ?? "production";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "0.0.0.0"]);

// The CLI calls the blueprint with no arguments, so argv is the only way to
// tell `blueprints deploy` from `functions test` and `dev`, which may point
// at a local web app.
const isDeploy = process.argv.includes("deploy");

// The deployed Function only sees the env passed here: apps/studio/.env is
// read on this machine, never by Sanity's runtime. On deploy the URL must be
// public https, because Sanity's runtime calls it.
function siteUrl(): string {
  const value = process.env.NEXT_PUBLIC_SITE_URL;
  if (!value) {
    throw new Error("NEXT_PUBLIC_SITE_URL must be set in apps/studio/.env");
  }
  const url = URL.parse(value);
  if (
    !url ||
    (isDeploy &&
      (url.protocol !== "https:" || LOCAL_HOSTS.has(url.hostname)))
  ) {
    throw new Error(
      "NEXT_PUBLIC_SITE_URL must be the deployed https web URL to deploy, not localhost"
    );
  }
  // The origin drops a trailing slash, so the Function never calls //api.
  return url.origin;
}

export default defineBlueprint({
  resources: [
    defineDocumentFunction({
      name: "auto-redirect",
      src: "./functions/auto-redirect",
      memory: 2,
      timeout: 30,
      event: {
        on: ["publish"],
        filter: '_type in ["page", "blog"] && delta::changedAny(slug.current)',
        projection:
          "{'beforeSlug': before().slug.current, 'slug': after().slug.current}",
      },
    }),
    defineSyncTagInvalidateFunction({
      name: "invalidate-tags",
      src: "./functions/invalidate-tags",
      // SANITY_REVALIDATE_SECRET is set with `sanity functions env add`, so it
      // never enters the stack definition.
      env: { NEXT_PUBLIC_SITE_URL: siteUrl() },
      // Scope to this dataset so non-prod publishes don't purge prod cache.
      event: {
        resource: { type: "dataset", id: `${projectId}.${dataset}` },
      },
    }),
  ],
});
