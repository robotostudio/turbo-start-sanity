"use client";

import dynamic from "next/dynamic";

/**
 * `OptimisticBlockOrder` in its own chunk. The bundler puts every client
 * component a page imports into that page's main script, rendered or not,
 * so a direct import would ship the `useOptimistic` code to every visitor.
 * Loaded this way, it reaches the browser only when the page builder
 * renders it, in a draft-mode session.
 */
export const OptimisticBlockOrder = dynamic(async () => {
  const loaded = await import("@/components/optimistic-block-order");

  return loaded.OptimisticBlockOrder;
});
