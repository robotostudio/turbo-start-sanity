import { getDynamicFetchOptions, SanityLive } from "@workspace/sanity/live";
import { draftMode } from "next/headers";
import type { JSX } from "react";

import { revalidateSyncTags } from "@/app/actions/revalidate";
import { PreviewBar } from "@/components/preview-bar";
import { VisualEditingLayer } from "@/components/visual-editing-layer";

/**
 * Live updates plus the Presentation overlay. The overlay renders wherever a
 * validated draft-mode session exists — production included — which is what
 * lets the deployed Studio preview the live site.
 */
export async function LivePreviewLayer(): Promise<JSX.Element> {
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
