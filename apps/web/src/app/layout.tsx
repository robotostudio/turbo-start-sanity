import { Analytics } from "@vercel/analytics/next";

import "@workspace/ui/globals.css";
import type { Metadata, Viewport } from "next";
import type { JSX } from "react";
import { preconnect, prefetchDNS } from "react-dom";

import { SiteShell } from "@/app/site-shell";
import { SkipLink } from "@/components/skip-link";
import { fontMono, fontSans } from "@/lib/fonts";
import { FALLBACK_SITE_CONFIG } from "@/lib/seo";

export const metadata: Metadata = {
  title: FALLBACK_SITE_CONFIG.title,
  description: FALLBACK_SITE_CONFIG.description,
};

// Browser chrome follows the OS scheme: --background in each theme.
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>): JSX.Element {
  preconnect("https://cdn.sanity.io");
  prefetchDNS("https://cdn.sanity.io");

  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${fontSans.variable} ${fontMono.variable} font-sans antialiased`}
      >
        <SkipLink />
        {/* No-JS fallback: the footer is revealed by a JS-set --footer-height,
            so with JS off drop it into normal flow. Images render their own
            plain <img> in a per-image noscript (SanityImage); hide the lib's
            LQIP placeholder here so it doesn't stack under that fallback. */}
        <noscript>
          <style>{`
            .footer-pinned { position: static !important; height: auto !important; }
            .footer-pinned::before, .footer-pinned::after { display: none !important; }
            img[data-lqip] { display: none !important; }
          `}</style>
        </noscript>
        <SiteShell>{children}</SiteShell>
        <Analytics />
      </body>
    </html>
  );
}
