import { env } from "@workspace/env/client";
// oxlint-disable-next-line import/no-unassigned-import -- imported for its side effect: it validates the server env, so `next dev` and `next build` fail fast (CLAUDE.md)
import "@workspace/env/server";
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
let redirectsOnce: Promise<QueryRedirectsResult> | undefined = undefined;

async function fetchRedirects(): Promise<QueryRedirectsResult> {
  try {
    return await client.fetch(queryRedirects);
  } catch (error) {
    const status =
      error instanceof Object && "statusCode" in error
        ? String(error.statusCode)
        : "no response";

    logger.error(
      `Sanity redirects fetch failed (project ${env.NEXT_PUBLIC_SANITY_PROJECT_ID}, dataset ${env.NEXT_PUBLIC_SANITY_DATASET}, status ${status}): building with no Sanity redirects`,
    );

    return [];
  }
}

async function loadRedirects(): Promise<QueryRedirectsResult> {
  return safeRedirects(await fetchRedirects());
}

/**
 * Who may frame the site: itself, the Studio (Presentation previews the site
 * in an iframe) and the Sanity Dashboard, which frames the Studio in turn —
 * `frame-ancestors` checks every page above the site, not only its parent.
 * The Dashboard is pinned to its own host: `*.sanity.io` would also match
 * `cdn.sanity.io`, which serves files any Sanity account can upload.
 * `next dev` also allows a local Studio, because a local `.env` often names
 * the deployed one. Framing only: a full CSP would have to list every script.
 */
const studioUrl = new URL(env.NEXT_PUBLIC_SANITY_STUDIO_URL);

// `z.url()` accepts `https://*.sanity.studio`, and `.origin` keeps the `*`,
// which would let every Studio frame the site again.
if (
  !/^https?:$/u.test(studioUrl.protocol) ||
  studioUrl.hostname.includes("*")
) {
  throw new Error("NEXT_PUBLIC_SANITY_STUDIO_URL must be one http(s) origin");
}

const frameAncestors = [
  "'self'",
  studioUrl.origin,
  "https://www.sanity.io",
  ...(process.env.NODE_ENV === "development" ? ["http://localhost:3333"] : []),
].join(" ");

const securityHeaders = [
  {
    key: "Content-Security-Policy",
    value: `frame-ancestors ${frameAncestors}`,
  },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
  // Off Vercel only: Vercel already sends HSTS, which this would replace.
  // Browsers ignore it over plain HTTP, so local dev is unaffected.
  // `next start` drops these headers on `redirects()` responses.
  ...(process.env.VERCEL_ENV
    ? []
    : [{ key: "Strict-Transport-Security", value: "max-age=63072000" }]),
];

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
  headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  redirects: async () => {
    redirectsOnce ??= loadRedirects();

    return redirectsOnce;
  },
};

export default nextConfig;
