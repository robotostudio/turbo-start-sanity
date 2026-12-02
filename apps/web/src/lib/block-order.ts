interface BlockOrderAction {
  id?: string;
  document?: { pageBuilder?: unknown };
}

/**
 * Applies a Presentation mutation to the page builder's block order.
 *
 * The action carries the raw document, not the GROQ projection the page
 * rendered from, so only its `_key` order is usable. Keys with no rendered
 * block (a just-inserted one) are dropped until revalidation projects them.
 */
export function reorderBlockKeys(
  currentKeys: string[],
  action: BlockOrderAction,
  documentId: string
): string[] {
  const pageBuilder = action.document?.pageBuilder;
  // `action` is untyped and comes off the mutation stream, so a truthy
  // non-array `pageBuilder` would throw out of `for...of` mid-render.
  if (action.id !== documentId || !Array.isArray(pageBuilder)) {
    return currentKeys;
  }

  const rendered = new Set(currentKeys);
  const reordered: string[] = [];
  for (const raw of pageBuilder) {
    const key = (raw as { _key?: unknown } | null)?._key;
    if (typeof key === "string" && rendered.has(key)) {
      reordered.push(key);
    }
  }
  return reordered;
}
