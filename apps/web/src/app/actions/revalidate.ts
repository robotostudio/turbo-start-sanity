"use server";

import { parseTags } from "next-sanity/live";
import { revalidateTag, updateTag } from "next/cache";
import { draftMode } from "next/headers";

// Server action run by <SanityLive> on every live content-change event.
// Draft: `updateTag` (read-your-own-writes) so editors see their own edit in
// Presentation. Published: `revalidateTag` + `"refresh"` so open visitor tabs
// re-render with the new content.
export async function revalidateSyncTags(
  // oxlint-disable-next-line roboto/no-unknown-parameters -- a server action's argument comes from the client; parseTags below is its parser, as in next-sanity's own revalidateSyncTagsAction
  unsafeTags: unknown,
): Promise<"refresh" | undefined> {
  const { isEnabled: isDraftMode } = await draftMode();
  const { tags } = parseTags(unsafeTags);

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
