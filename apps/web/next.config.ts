import { env } from "@workspace/env/client";
// oxlint-disable-next-line import/no-unassigned-import -- imported for its side effect: it validates the server env, so `next dev` and `next build` fail fast (CLAUDE.md)
import "@workspace/env/server";
import { client } from "@workspace/sanity/client";
import { queryRedirects } from "@workspace/sanity/query";
import type { NextConfig } from "next";
import { sanity } from "next-sanity/live/cache-life";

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
  async redirects() {
    const redirects = await client.fetch(queryRedirects);

    return redirects.map((redirect) => ({
      source: redirect.source,
      destination: redirect.destination,
      permanent: redirect.permanent,
    }));
  },
};

export default nextConfig;
