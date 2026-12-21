"use server";

import { Logger } from "@workspace/logger";
import { parseTags } from "next-sanity/live";
import { revalidateTag, updateTag } from "next/cache";
import { draftMode } from "next/headers";

import { MAX_SYNC_TAGS } from "@/lib/sync-tags";

const logger = new Logger("RevalidateSyncTagsAction");

// Server action run by <SanityLive> on every live content-change event.
// Draft: `updateTag` (read-your-own-writes) so editors see their own edit in
// Presentation. Published: `revalidateTag` + `"refresh"` so open visitor tabs
// re-render with the new content.
//
// It stays public: <SanityLive> calls it from every visitor's browser, so its
// id is in the page HTML and it cannot hold a secret. The cap bounds what one
// call clears, not how often anyone calls it.
export async function revalidateSyncTags(
  // oxlint-disable-next-line roboto/no-unknown-parameters -- a server action's argument comes from the client; parseTags below is its parser, as in next-sanity's own revalidateSyncTagsAction
  unsafeTags: unknown,
): Promise<"refresh" | undefined> {
  const { isEnabled: isDraftMode } = await draftMode();
  const { tags } = parseTags(unsafeTags);

  if (tags.length > MAX_SYNC_TAGS) {
    // A warning, not an error: anyone can reach this branch, as with the
    // webhook's unauthorized requests. A real event carries a handful of tags.
    logger.warn("Refused a live revalidate over the tag cap", {
      tagCount: tags.length,
      maxTags: MAX_SYNC_TAGS,
    });

    return undefined;
  }

  for (const tag of tags) {
    if (isDraftMode) {
      updateTag(tag);
    } else {
      revalidateTag(tag, { expire: 0 });
    }
  }

  // No refresh in draft: `updateTag` (with `cacheTag` in live.ts) surfaces the
  // edit live, and a `router.refresh()` here flashes prefetched sibling routes.
  return isDraftMode ? undefined : "refresh";
}
