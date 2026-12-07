import "@workspace/ui/globals.css";

import { Analytics } from "@vercel/analytics/next";
import {
  type DynamicFetchOptions,
  getDynamicFetchOptions,
  SanityLive,
} from "@workspace/sanity/live";
import type { Metadata, Viewport } from "next";
import { draftMode } from "next/headers";
import { Suspense } from "react";
import { preconnect, prefetchDNS } from "react-dom";

import { revalidateSyncTags } from "@/app/actions/revalidate";
import { CachedFooter, DynamicFooter } from "@/components/footer";
import { CombinedJsonLd } from "@/components/json-ld";
import { menuLinkIcons } from "@/components/elements/menu-link-icons";
import { Navbar } from "@/components/navbar";
import { PreviewBar } from "@/components/preview-bar";
import { Providers } from "@/components/providers";
import { ScrollToTop } from "@/components/scroll-to-top";
import { SkipLink } from "@/components/skip-link";
import { StickyFooter } from "@/components/sticky-footer";
import { VisualEditingLayer } from "@/components/visual-editing-layer";
import { fontMono, fontSans } from "@/lib/fonts";
import { getGithubStars } from "@/lib/github-stars";
import { getNavigationData } from "@/lib/navigation";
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

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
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
        <Providers>
          <ScrollToTop />
          <div
            className="relative"
            id="page-shell"
            style={{ marginBottom: "var(--footer-height)" }}
          >
            {/* Session-gated, not environment-gated, so the deployed Studio can
                edit the nav; the published fallback keeps real content in the
                static shell. */}
            <Suspense fallback={<PublishedNavbar />}>
              <DynamicNavbar />
            </Suspense>
            <div className="relative z-10 min-h-dvh bg-background pt-16 lg:-mt-16">
              {children}
            </div>
          </div>
          <StickyFooter>
            <Suspense
              fallback={<CachedFooter perspective="published" stega={false} />}
            >
              <DynamicFooter />
            </Suspense>
          </StickyFooter>
          {/* Reads draftMode(), so it must stay behind Suspense — otherwise the
              whole layout opts out of prerendering for every visitor. */}
          <Suspense fallback={null}>
            <LivePreviewLayer />
          </Suspense>
          <Suspense fallback={null}>
            <CombinedJsonLd includeOrganization includeWebsite />
          </Suspense>
        </Providers>
        <Analytics />
      </body>
    </html>
  );
}

/**
 * Live updates plus the Presentation overlay. The overlay renders wherever a
 * validated draft-mode session exists — production included — which is what
 * lets the deployed Studio preview the live site.
 */
async function LivePreviewLayer() {
  const { isEnabled: isDraftMode } = await draftMode();
  const { perspective } = await getDynamicFetchOptions();
  return (
    <>
      <SanityLive action={revalidateSyncTags} includeDrafts={isDraftMode} />
      {isDraftMode && (
        <>
          <PreviewBar />
          <VisualEditingLayer inlineEditing={perspective === "drafts"} />
        </>
      )}
    </>
  );
}

async function DynamicNavbar() {
  const { perspective, stega } = await getDynamicFetchOptions();
  return <CachedNavbar perspective={perspective} stega={stega} />;
}

/** Static shell for the nav. A Suspense fallback renders in the parent, so it
 * may only await cached data — `getGithubStars` memoizes at runtime, so the
 * count arrives with DynamicNavbar instead. */
async function PublishedNavbar() {
  const { navbarData, settingsData } = await getNavigationData({
    perspective: "published",
    stega: false,
  });
  return (
    <Navbar
      menuIcons={menuLinkIcons(navbarData)}
      navbarData={navbarData}
      settingsData={settingsData}
    />
  );
}

async function CachedNavbar({ perspective, stega }: DynamicFetchOptions) {
  const { navbarData, settingsData } = await getNavigationData({
    perspective,
    stega,
  });
  const stars = await getGithubStars(navbarData?.gitHubUrl);

  return (
    <Navbar
      menuIcons={menuLinkIcons(navbarData)}
      navbarData={navbarData}
      settingsData={settingsData}
      stars={stars}
    />
  );
}
