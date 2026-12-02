import type { JSX, ReactNode } from "react";
import { Suspense } from "react";

import { LivePreviewLayer } from "@/app/live-preview-layer";
import { SiteNavbar } from "@/app/site-navbar";
import { CachedFooter, DynamicFooter } from "@/components/footer";
import { CombinedJsonLd } from "@/components/json-ld";
import { Providers } from "@/components/providers";
import { ScrollToTop } from "@/components/scroll-to-top";
import { StickyFooter } from "@/components/sticky-footer";

/** Everything inside <body> around the page: the navbar, the footer, the live
 * preview layer and the site-wide JSON-LD, inside the client providers. */
export function SiteShell({
  children,
}: Readonly<{ children: ReactNode }>): JSX.Element {
  return (
    <Providers>
      <ScrollToTop />
      <div
        className="relative"
        id="page-shell"
        style={{ marginBottom: "var(--footer-height)" }}
      >
        <SiteNavbar />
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
  );
}
