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

// The deployed Function only sees the env passed here: apps/studio/.env is
// read on this machine at deploy time, never by Sanity's runtime.
function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} must be set to deploy the blueprint`);
  }
  return value;
}

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "0.0.0.0"]);

// Sanity's runtime calls this URL, so it must be public and https.
function requireSiteUrl(): string {
  const value = requireEnv("NEXT_PUBLIC_SITE_URL");
  const url = URL.parse(value);
  if (url?.protocol !== "https:" || LOCAL_HOSTS.has(url.hostname)) {
    throw new Error(
      "NEXT_PUBLIC_SITE_URL must be the deployed https web URL, not localhost"
    );
  }
  return value;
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
      env: {
        NEXT_PUBLIC_SITE_URL: requireSiteUrl(),
        SANITY_REVALIDATE_SECRET: requireEnv("SANITY_REVALIDATE_SECRET"),
      },
      // Scope to this dataset so non-prod publishes don't purge prod cache.
      event: {
        resource: { type: "dataset", id: `${projectId}.${dataset}` },
      },
    }),
  ],
});
