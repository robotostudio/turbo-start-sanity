import type { PortableTextNode } from "./portable-text-to-markdown";

/** A node as the official serializer types it: `_type` set, `_key` never null. */
export type TypedNode = PortableTextNode & { _type: string; _key?: string };

/**
 * Four fixes to the input the library can't make itself:
 * - `customLink` (this schema's link) becomes the standard `link` mark, the
 *   only one whose label the library escapes (`[`, `]`, `\`), so a label can't
 *   end early and let the target's text parse as a link of its own.
 * - `\r\n` and a bare `\r` become `\n`: CommonMark ends a line at `\r` too,
 *   but the library only escapes line starts after `\n`, so text after a bare
 *   `\r` could open a heading or a reference definition.
 * - A span with two link marks keeps the first: nested Markdown links break.
 * - A `\` at the end of span text gets an invisible U+200C after it, so it
 *   can't escape markup a renderer writes next, such as a link's `[`.
 */
export function prepareBlocks(blocks: PortableTextNode[]): TypedNode[] {
  return blocks.map((block) => {
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- SAFETY: every node Sanity stores has a string `_type` and `_key`; the loose fields only mirror the GROQ projection.
    const node = block as TypedNode;

    if (node._type !== "block") {
      return node;
    }

    const { children, markDefs } = node;

    const linkKeys = new Set(
      (markDefs || []).flatMap((def) =>
        def._type === "customLink" && def._key ? [def._key] : [],
      ),
    );

    return {
      ...node,
      // oxlint-disable-next-line oxc/no-map-spread -- the blocks are the caller's data: copy, never mutate.
      children: children?.map((child) => {
        // An empty span still runs: its extra link marks must go too.
        let text = (child.text || "").replaceAll(/\r\n?/gu, "\n");

        // The library escapes a `\` only when it sees punctuation next in the
        // span text, never the markup a renderer writes after it (a link's
        // `[`, a closing `**`), so a trailing `\` could escape that. An
        // invisible U+200C after it makes CommonMark read the `\` as literal,
        // and unlike a space it doesn't stop bold or italic from closing.
        // Link labels are escaped by the library, and code spans are raw.
        if (
          text.endsWith("\\") &&
          child.marks?.some((mark) => linkKeys.has(mark) || mark === "code") !==
            true
        ) {
          text = `${text}\u200C`;
        }

        // Markdown links can't nest, so a span keeps only its first link.
        const firstLink = child.marks?.find((mark) => linkKeys.has(mark));

        const marks = child.marks?.filter(
          (mark) => mark === firstLink || !linkKeys.has(mark),
        );

        return { ...child, text, marks };
      }),
      // oxlint-disable-next-line oxc/no-map-spread -- the blocks are the caller's data: copy, never mutate.
      markDefs: markDefs?.map((def) =>
        def._type === "customLink" ? { ...def, _type: "link" } : def,
      ),
    };
  });
}
