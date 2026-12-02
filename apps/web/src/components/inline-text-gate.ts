const EDIT_ATTR = "data-inline-edit";

/** A Portable Text span's text: its own plain string, so its words are typeable. */
const SPAN_TEXT = /\.children\[_key=="[^"]+"\]\.text$/u;

/**
 * Opt-in: a flagged element, or a Portable Text span whose element holds only
 * its text. Never inside a click target, whose handler the click capture would
 * swallow. Only flag `string` fields: a multi-line `text` field looks the same.
 */
export function isInlineEditable(element: Element, path: string): boolean {
  const onlyText =
    element.childNodes.length === 1 && element.firstChild instanceof Text;

  if (
    !onlyText ||
    element.closest("a, button, summary, label, [role=button]")
  ) {
    return false;
  }

  return element.hasAttribute(EDIT_ATTR) || SPAN_TEXT.test(path);
}
