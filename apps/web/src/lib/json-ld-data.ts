"use cache";

import { sanityFetch } from "@workspace/sanity/live";
import { querySettingsData } from "@workspace/sanity/query";
import type { QuerySettingsDataResult } from "@workspace/sanity/types";

import { handleErrors } from "@/utils";

export async function getJsonLdSettings(): Promise<
  QuerySettingsDataResult | undefined
> {
  // sanityFetch (not raw client.fetch) registers Sanity Live tags so settings edits invalidate this.
  const [res] = await handleErrors(
    sanityFetch({
      query: querySettingsData,
      perspective: "published",
      stega: false,
    }),
  );

  return res?.data;
}
