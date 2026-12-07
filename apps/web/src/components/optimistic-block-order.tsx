"use client";

import { useOptimistic } from "@sanity/visual-editing/react";
import type { JSX, ReactNode } from "react";

import { BlockGrid } from "@/components/block-grid";
import { reorderBlockKeys } from "@/lib/block-order";
import type { RawPageBuilderDocument } from "@/lib/block-order";

export interface OptimisticBlockOrderProps {
  readonly documentId: string;
  readonly initialKeys: string[];
  /** Rendered blocks, one per key in `initialKeys`, in the same order. */
  readonly blocks: ReactNode[];
  readonly dataSanity: string;
}

/**
 * The only client part of the page builder: reorders blocks the server
 * already rendered as soon as an editor drags one in Presentation, before
 * the page revalidates. Blocks arrive as rendered nodes, so no block
 * component ships to the browser through here.
 *
 * Each node was rendered for its original slot, so until revalidation a
 * moved block keeps that slot's layout: a hero dragged off the top stays
 * sticky, and the block that takes its place is not promoted to the first
 * slot. It mounts only for a page fetched with stega, which happens only in
 * a draft-mode session, and SanityLive replaces it on the next render.
 */
export function OptimisticBlockOrder({
  documentId,
  initialKeys,
  blocks,
  dataSanity,
}: OptimisticBlockOrderProps): JSX.Element | null {
  const keys = useOptimistic<string[], RawPageBuilderDocument | null>(
    initialKeys,
    (currentKeys, action) => reorderBlockKeys(currentKeys, action, documentId),
  );

  if (keys.length === 0) {
    return null;
  }

  const byKey = new Map(initialKeys.map((key, index) => [key, blocks[index]]));

  return <BlockGrid blocks={byKey} dataSanity={dataSanity} keys={keys} />;
}
