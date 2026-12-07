import "@workspace/env/client";
import "@workspace/env/server";

import { env } from "@workspace/env/client";
import { Logger } from "@workspace/logger";
import { client } from "@workspace/sanity/client";
import { queryRedirects } from "@workspace/sanity/query";
import type { QueryRedirectsResult } from "@workspace/sanity/types";
import type { NextConfig } from "next";
import { sanity } from "next-sanity/live/cache-life";

import { safeRedirects } from "./src/lib/redirects";

const logger = new Logger("NextConfig");

// Read once per build (Next asks more than once). A Sanity outage ships the
// build with no Sanity redirects rather than failing it, so the error line is
// the only sign.
let redirectsOnce: Promise<QueryRedirectsResult> | undefined;

async function loadRedirects(): Promise<QueryRedirectsResult> {
  let redirects: QueryRedirectsResult;
  try {
    redirects = await client.fetch(queryRedirects);
  } catch (error) {
    const status =
      (error as { statusCode?: number }).statusCode ?? "no response";
    logger.error(
      `Sanity redirects fetch failed (project ${env.NEXT_PUBLIC_SANITY_PROJECT_ID}, dataset ${env.NEXT_PUBLIC_SANITY_DATASET}, status ${status}): building with no Sanity redirects`
    );
    return [];
  }
  return safeRedirects(redirects);
}

const nextConfig: NextConfig = {
  transpilePackages: ["@workspace/ui", "@workspace/sanity-blocks"],
  reactCompiler: true,
  cacheComponents: true,
  partialPrefetching: true,
  cacheLife: { default: sanity },
  experimental: {
    inlineCss: true,
    turbopackRustReactCompiler: true,
  },
  logging: {
    fetches: {},
  },
  images: {
    minimumCacheTTL: 31_536_000,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "cdn.sanity.io",
        pathname: `/images/${env.NEXT_PUBLIC_SANITY_PROJECT_ID}/**`,
      },
    ],
  },
  redirects: () => {
    redirectsOnce ??= loadRedirects();
    return redirectsOnce;
  },
};

export default nextConfig;
