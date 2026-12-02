"use client";

import { useOptimistic } from "@sanity/visual-editing/react";
import { Fragment, type ReactNode } from "react";

import { reorderBlockKeys } from "@/lib/block-order";

interface OptimisticBlockOrderProps {
  readonly documentId: string;
  readonly initialKeys: string[];
  readonly blocks: Record<string, ReactNode>;
  readonly dataSanity: string;
}

/**
 * The only client part of the page builder: reorders blocks the server
 * already rendered as soon as an editor drags one in Presentation, before
 * the page revalidates. Blocks arrive as rendered nodes keyed by `_key`, so
 * no block component ships to the browser through here.
 */
export function OptimisticBlockOrder({
  documentId,
  initialKeys,
  blocks,
  dataSanity,
}: OptimisticBlockOrderProps) {
  // biome-ignore lint/suspicious/noExplicitAny: the mutation stream's action is untyped
  const keys = useOptimistic<string[], any>(
    initialKeys,
    (currentKeys, action) => reorderBlockKeys(currentKeys, action, documentId)
  );

  if (!keys.length) {
    return null;
  }

  return (
    <div className="grid min-w-0 grid-cols-1" data-sanity={dataSanity}>
      {keys.map((key) => (
        <Fragment key={key}>{blocks[key]}</Fragment>
      ))}
    </div>
  );
}
