"use cache";

import { Logger } from "@workspace/logger";
import {
  EMPTY_RESULT_REVALIDATE_SECONDS,
  sanityFetch,
} from "@workspace/sanity/live";
import { querySettingsData } from "@workspace/sanity/query";
import type { QuerySettingsDataResult } from "@workspace/sanity/types";
import { cacheLife } from "next/cache";

const logger = new Logger("JsonLdSettings");

export async function getJsonLdSettings(): Promise<
  QuerySettingsDataResult | undefined
> {
  try {
    // sanityFetch (not raw client.fetch) registers Sanity Live tags so settings edits invalidate this.
    const { data } = await sanityFetch({
      query: querySettingsData,
      perspective: "published",
      stega: false,
    });

    return data;
  } catch (error) {
    // A failed fetch sets no tags, so without this the empty result would keep
    // the default profile (a year) and no Settings edit could clear it.
    logger.error("Settings fetch failed", error);
    cacheLife({ revalidate: EMPTY_RESULT_REVALIDATE_SECONDS });

    return undefined;
  }
}
