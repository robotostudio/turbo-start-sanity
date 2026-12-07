import "@workspace/env/client";
import "@workspace/env/server";

import { env } from "@workspace/env/client";
import { client } from "@workspace/sanity/client";
import { queryRedirects } from "@workspace/sanity/query";
import type { NextConfig } from "next";
import { sanity } from "next-sanity/live/cache-life";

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
if (!/^https?:$/.test(studioUrl.protocol) || studioUrl.hostname.includes("*")) {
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
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  async redirects() {
    const redirects = await client.fetch(queryRedirects);
    return redirects.map((redirect) => ({
      source: redirect.source,
      destination: redirect.destination,
      permanent: redirect.permanent ?? false,
    }));
  },
};

export default nextConfig;
