import { Logger } from "@workspace/logger";
import type {
  revalidateTag as RevalidateTag,
  updateTag as UpdateTag,
} from "next/cache";
import type { draftMode } from "next/headers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MAX_SYNC_TAGS } from "@/lib/sync-tags";

const revalidateTag = vi.fn<typeof RevalidateTag>();

const updateTag = vi.fn<typeof UpdateTag>();

const isEnabled = { value: false };

vi.mock(import("next/cache"), () => ({ revalidateTag, updateTag }));

vi.mock(import("next/headers"), () => ({
  draftMode: vi.fn<typeof draftMode>(async () => ({
    isEnabled: isEnabled.value,
    enable: vi.fn<() => void>(),
    disable: vi.fn<() => void>(),
  })),
}));

const { revalidateSyncTags } = await import("./revalidate");

const tags = (count: number) =>
  Array.from({ length: count }, (_, index) => `sanity:tag-${index}`);

describe(revalidateSyncTags, () => {
  beforeEach(() => {
    revalidateTag.mockReset();
    updateTag.mockReset();
    isEnabled.value = false;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("revalidates a normal live event and asks for a refresh", async () => {
    await expect(revalidateSyncTags(tags(3))).resolves.toBe("refresh");
    expect(revalidateTag).toHaveBeenCalledTimes(3);
  });

  it("updates the tags in draft mode, with no refresh", async () => {
    isEnabled.value = true;

    await expect(revalidateSyncTags(tags(3))).resolves.toBeUndefined();
    expect(updateTag).toHaveBeenCalledTimes(3);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("accepts exactly the cap", async () => {
    await revalidateSyncTags(tags(MAX_SYNC_TAGS));

    expect(revalidateTag).toHaveBeenCalledTimes(MAX_SYNC_TAGS);
  });

  it.each([false, true])(
    "refuses more than the cap and clears nothing (draft: %s)",
    async (draft) => {
      isEnabled.value = draft;
      // A fresh spy per case: afterEach restores it, so a count left over
      // from the published case cannot pass the draft case.
      const logError = vi.spyOn(Logger.prototype, "error").mockReturnValue();

      await expect(
        revalidateSyncTags(tags(MAX_SYNC_TAGS + 1)),
      ).resolves.toBeUndefined();
      expect(revalidateTag).not.toHaveBeenCalled();
      expect(updateTag).not.toHaveBeenCalled();
      expect(logError).toHaveBeenCalledExactlyOnceWith(expect.any(String), {
        tagCount: MAX_SYNC_TAGS + 1,
        maxTags: MAX_SYNC_TAGS,
      });
    },
  );
});
