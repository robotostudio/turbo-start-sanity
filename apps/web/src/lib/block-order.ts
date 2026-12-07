/** The raw document off the mutation stream. Nothing validates it, so its
 * page builder may be anything until the reorder checks it. */
export interface RawPageBuilderDocument {
  readonly pageBuilder?: unknown;
}

interface BlockOrderAction {
  id?: string;
  document?: RawPageBuilderDocument | null;
}

/**
 * One React key per block, unique across the list. A block keeps its own
 * `_key` the first time it appears. A key-less block, or one repeating an
 * earlier `_key`, gets a key that no real `_key` in the list uses, so no
 * mutation can name it and an optimistic reorder drops it until
 * revalidation.
 */
export function blockKeys(
  blocks: readonly ({ _key?: string | null } | null | undefined)[],
): string[] {
  const real = new Set(blocks.map((block) => block?._key));
  const used = new Set<string>();

  return blocks.map((block, index) => {
    let key = block?._key;

    if (!key || used.has(key)) {
      key = `unkeyed-${index}`;

      while (real.has(key) || used.has(key)) {
        key = `${key}-`;
      }
    }

    used.add(key);

    return key;
  });
}

/**
 * Applies a Presentation mutation to the page builder's block order.
 *
 * The action carries the raw document, not the GROQ projection the page
 * rendered from, so only its `_key` order is usable. Keys with no rendered
 * block (a just-inserted one) are dropped until revalidation projects them,
 * and a repeated `_key` keeps only its first position.
 */
export function reorderBlockKeys(
  currentKeys: string[],
  action: BlockOrderAction,
  documentId: string,
): string[] {
  const pageBuilder = action.document?.pageBuilder;

  // `action` is untyped and comes off the mutation stream, so a truthy
  // non-array `pageBuilder` would throw out of `for...of` mid-render.
  if (action.id !== documentId || !Array.isArray(pageBuilder)) {
    return currentKeys;
  }

  const rendered = new Set(currentKeys);
  const reordered: string[] = [];

  const items: unknown[] = pageBuilder;

  for (const raw of items) {
    const rawKey = raw instanceof Object && "_key" in raw ? raw._key : null;
    // Only a key the page rendered counts, so an unvalidated `_key` of any
    // other shape never gets through.
    const key = currentKeys.find((current) => current === rawKey);

    if (key && rendered.has(key)) {
      reordered.push(key);
      rendered.delete(key);
    }
  }

  return reordered;
}
