// What a screen reader hears after a link that opens a new tab. Sighted users
// get no cue either way, so the note is visually hidden.
export const NEW_TAB_NOTE = " (opens in a new tab)";

/** Visually hidden suffix for a link with `target="_blank"`. */
export function NewTabNote() {
  return <span className="sr-only">{NEW_TAB_NOTE}</span>;
}
