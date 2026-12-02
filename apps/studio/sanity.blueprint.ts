// oxlint-disable-next-line import/no-unassigned-import -- loads .env into process.env before the reads below; it has no export
import "dotenv/config";
import {
  defineBlueprint,
  defineDocumentFunction,
  defineSyncTagInvalidateFunction,
} from "@sanity/blueprints";

const projectId = process.env.SANITY_STUDIO_PROJECT_ID;

if (!projectId) {
  throw new Error(
    "SANITY_STUDIO_PROJECT_ID must be set to deploy the blueprint",
  );
}

const dataset = process.env.SANITY_STUDIO_DATASET || "production";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "0.0.0.0"]);

// The CLI calls the blueprint with no arguments, so argv is the only way to
// tell which command loaded it. Only `functions test` and `functions dev`
// may use a local web app; every other command, deploy in any spelling
// included, needs the URL the deployed Function will call.
const [command, subcommand] = process.argv.slice(2);

const isLocalRun =
  (command === "functions" && ["test", "dev"].includes(subcommand || "")) ||
  command === "functions:test" ||
  command === "functions:dev";

// The deployed Function only sees the env passed here: apps/studio/.env is
// read on this machine, never by Sanity's runtime.
function siteUrl(): string {
  const value = process.env.NEXT_PUBLIC_SITE_URL;

  if (!value) {
    throw new Error("NEXT_PUBLIC_SITE_URL must be set in apps/studio/.env");
  }

  const url = URL.parse(value);

  if (!(url?.protocol === "https:" || url?.protocol === "http:")) {
    throw new Error("NEXT_PUBLIC_SITE_URL must be an http(s) URL");
  }

  if (
    !isLocalRun &&
    (url.protocol !== "https:" || LOCAL_HOSTS.has(url.hostname))
  ) {
    throw new Error(
      "NEXT_PUBLIC_SITE_URL must be the deployed https web URL; localhost works only for `functions test` and `functions dev`",
    );
  }

  // The web app has no basePath, so a path here would make the Function POST
  // to <path>/api and 404. The origin also drops a bare trailing slash.
  if (url.pathname !== "/") {
    throw new Error(
      "NEXT_PUBLIC_SITE_URL must be the site root, with no path: the web app has no basePath",
    );
  }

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
