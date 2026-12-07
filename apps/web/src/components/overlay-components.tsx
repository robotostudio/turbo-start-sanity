import type { OverlayComponentResolver } from "@sanity/visual-editing/react";

import { InlineText } from "@/components/inline-text";
import { isInlineEditable } from "@/components/inline-text-gate";

/** A resolver, not a `plugins` HUD: only the resolver waits for the
 * optimistic actor `useDocuments` needs. */
export const overlayComponents: OverlayComponentResolver = ({
  element,
  node,
}) => (isInlineEditable(element, node.path) ? InlineText : undefined);
