import { sanityFetch } from "@workspace/sanity/live";
import type { DynamicFetchOptions } from "@workspace/sanity/live";
import {
  queryGlobalSeoSettings,
  queryNavbarData,
} from "@workspace/sanity/query";
import type {
  QueryGlobalSeoSettingsResult,
  QueryNavbarDataResult,
} from "@workspace/sanity/types";

import { navbarSettings } from "@/lib/navbar-settings";
import type { NavbarSettings } from "@/lib/navbar-settings";

/** The Settings singleton as its own cache entry, so the navbar and footer
 * share one fetch instead of baking private copies into their boundaries.
 * Sync tags still reach both callers — Next propagates a nested `'use cache'`
 * entry's tags to the enclosing one, on hit as well as on miss. */
export async function getGlobalSettings({
  perspective,
  stega,
}: DynamicFetchOptions): Promise<QueryGlobalSeoSettingsResult> {
  "use cache";

  const { data } = await sanityFetch({
    query: queryGlobalSeoSettings,
    perspective,
    stega,
  });

  return data;
}

export async function getNavigationData({
  perspective,
  stega,
}: DynamicFetchOptions): Promise<{
  navbarData: QueryNavbarDataResult;
  settingsData: NavbarSettings | null;
}> {
  "use cache";

  const [navbarData, settingsData] = await Promise.all([
    sanityFetch({ query: queryNavbarData, perspective, stega }),
    getGlobalSettings({ perspective, stega }),
  ]);

  return {
    navbarData: navbarData.data,
    settingsData: navbarSettings(settingsData),
  };
}
