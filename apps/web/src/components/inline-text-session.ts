"use client";

import { Logger } from "@workspace/logger";
import { stegaClean } from "next-sanity";

const logger = new Logger("inline-text");

/** One edit's state, shared by its listeners. */
export interface EditSession {
  readonly element: HTMLElement;
  /** React's text node, rewritten in place for the whole edit. */
  readonly own: Text;
  readonly save: (text: string) => Promise<boolean>;
  readonly onEnter: () => void;
  readonly listeners: AbortController;
  readonly observer: MutationObserver;
  /** Last text React rendered, stega included. */
  rendered: string;
  typed: string;
  caret: number;
  edited: boolean;
  typing: boolean;
  composing: boolean;
  missedRender: boolean;
  /** Text and selection as the IME started, to rebuild from after a missed render. */
  composeFrom: { text: string; start: number; end: number };
  /** Set once a paste or re-home replaces nodes the undo history points at. */
  staleUndo: boolean;
  cancelled: boolean;
  aborted: boolean;
}

export function caretOffset(element: HTMLElement): number | null {
  const selection = element.ownerDocument.getSelection();

  if (
    !selection ||
    selection.rangeCount === 0 ||
    !element.contains(selection.anchorNode)
  ) {
    return null;
  }

  const range = selection.getRangeAt(0);
  const upToCaret = range.cloneRange();
  upToCaret.selectNodeContents(element);
  upToCaret.setEnd(range.endContainer, range.endOffset);

  return upToCaret.toString().length;
}

export function placeCaret(element: HTMLElement, offset: number): void {
  const range = element.ownerDocument.createRange();
  const text = element.firstChild;

  if (text instanceof Text) {
    range.setStart(text, Math.min(offset, text.length));
    range.collapse(true);
  } else {
    range.selectNodeContents(element);
    range.collapse(false);
  }

  const selection = element.ownerDocument.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
}

function ownIsOnlyChild({ element, own }: EditSession): boolean {
  return element.firstChild === own && element.childNodes.length === 1;
}

// Rewrite React's node in place: Portable Text spans are nodes React keeps
// and later updates or removes.
export function show(session: EditSession, text: string): void {
  session.own.textContent = text;

  if (!ownIsOnlyChild(session)) {
    session.element.replaceChildren(session.own);
  }
}

// The browser can swap React's node, as a paste over a selection does.
export function keepOwnNode(session: EditSession): void {
  if (ownIsOnlyChild(session)) {
    return;
  }

  session.staleUndo = true;
  const offset = caretOffset(session.element) ?? session.caret;
  session.typed = session.element.textContent || "";
  show(session, session.typed);
  placeCaret(session.element, offset);
}

export function restoreTyped(session: EditSession): void {
  show(session, session.typed);
  placeCaret(session.element, session.caret);
}

function onRender(session: EditSession): void {
  const { element } = session;

  // React removed its node: the DOM is React's again and the path may be gone.
  if (!element.contains(session.own)) {
    session.aborted = true;
    element.blur();

    return;
  }

  const now = element.textContent || "";

  if (now === session.typed) {
    return;
  }

  session.rendered = now;

  if (!session.edited) {
    session.typed = stegaClean(now);
    // Rewriting the node collapses a live range to offset 0.
    restoreTyped(session);

    return;
  }

  // Rewriting mid-composition breaks the IME; restore once it ends.
  if (session.composing) {
    session.missedRender = true;

    return;
  }

  restoreTyped(session);
}

// `beforeinput` marks a change as typed; any other change is a render.
function onMutation(session: EditSession): void {
  if (session.typing) {
    session.typing = false;
    keepOwnNode(session);

    return;
  }

  onRender(session);
}

export function createSession(
  element: HTMLElement,
  own: Text,
  save: (text: string) => Promise<boolean>,
  onEnter: () => void,
): EditSession {
  const rendered = own.data;
  // Stega trails the text invisibly; left in, Backspace deletes nothing visible.
  const typed = stegaClean(rendered);

  const session: EditSession = {
    element,
    own,
    save,
    onEnter,
    listeners: new AbortController(),
    observer: new MutationObserver(() => onMutation(session)),
    rendered,
    typed,
    caret: typed.length,
    edited: false,
    typing: false,
    composing: false,
    missedRender: false,
    composeFrom: { text: typed, start: typed.length, end: typed.length },
    staleUndo: false,
    cancelled: false,
    aborted: false,
  };

  return session;
}

export function endSession({
  element,
  listeners,
  observer,
}: EditSession): void {
  listeners.abort();
  observer.disconnect();
  element.removeAttribute("contenteditable");
  element.removeAttribute("spellcheck");
  element.style.removeProperty("outline");
}

export function onBlur(session: EditSession): void {
  endSession(session);
  const { element } = session;

  // A removed element (block deleted, field cleared elsewhere) never saves.
  if (session.aborted || !element.isConnected) {
    return;
  }

  const text = stegaClean(session.typed);

  // Empty counts as cancel: a cleared field unmounts its element and fails
  // validation.
  if (
    session.cancelled ||
    !text.trim() ||
    text === stegaClean(session.rendered)
  ) {
    show(session, session.rendered);

    return;
  }

  show(session, text);

  void restoreIfUnsaved(session, text);
}

/** Puts the rendered text back when a save fails and the typed text still shows. */
async function restoreIfUnsaved(
  session: EditSession,
  text: string,
): Promise<void> {
  // Only a local failure resolves false; the Studio's own write is
  // fire-and-forget.
  if (await session.save(text)) {
    return;
  }

  const { element, own } = session;

  if (element.contains(own) && own.data === text) {
    own.textContent = session.rendered;
  }
}

/**
 * Runs one save and resolves whether it went through. `getDocument` throws for
 * an untracked id, and `patch` rejects when its snapshot is missing: both
 * resolve false, so the caller puts the rendered text back.
 */
export async function trySave(
  patch: () => void | Promise<void>,
  path: string,
): Promise<boolean> {
  try {
    await patch();

    return true;
  } catch (error) {
    logger.error(`patch failed for ${path}`, error);

    return false;
  }
}
