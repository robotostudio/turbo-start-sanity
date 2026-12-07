import { getDynamicFetchOptions } from "@workspace/sanity/live";
import type { DynamicFetchOptions } from "@workspace/sanity/live";
import type { JSX } from "react";
import { Suspense } from "react";

import { menuLinkIcons } from "@/components/elements/menu-link-icons";
import { Navbar } from "@/components/navbar";
import { getGithubStars } from "@/lib/github-stars";
import { getNavigationData } from "@/lib/navigation";

/** Session-gated, not environment-gated, so the deployed Studio can edit the
 * nav; the published fallback keeps real content in the static shell. */
export function SiteNavbar(): JSX.Element {
  return (
    <Suspense fallback={<PublishedNavbar />}>
      <DynamicNavbar />
    </Suspense>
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
