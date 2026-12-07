"use client";

import {
  caretOffset,
  endSession,
  keepOwnNode,
  restoreTyped,
} from "@/components/inline-text-session";
import type { EditSession } from "@/components/inline-text-session";

export function onBeforeInput(session: EditSession, event: InputEvent): void {
  // Drops skip the paste cleanup, and stale undo would edit a detached node.
  if (
    event.inputType === "insertFromDrop" ||
    (session.staleUndo && event.inputType.startsWith("history"))
  ) {
    event.preventDefault();

    return;
  }

  session.typing = true;
  // A keystroke that changes nothing leaves no mutation to clear the flag.
  setTimeout(() => {
    session.typing = false;
  }, 0);
}

export function onInput(session: EditSession): void {
  session.typing = false;
  session.edited = true;

  // After a mid-composition render the DOM is stale; compositionend rebuilds.
  if (session.missedRender) {
    return;
  }

  session.typed = session.element.textContent || "";
  session.caret = caretOffset(session.element) ?? session.caret;
  keepOwnNode(session);
}

export function onSelectionChange(session: EditSession): void {
  // Firefox fires no blur when a focused element is removed.
  if (!session.element.isConnected) {
    endSession(session);

    return;
  }

  session.caret = caretOffset(session.element) ?? session.caret;
}

export function onCompositionStart(session: EditSession): void {
  session.composing = true;

  // `caret` is the selection end; a composition replaces the selection.
  const selected =
    session.element.ownerDocument.getSelection()?.toString() || "";

  session.composeFrom = {
    text: session.typed,
    start: Math.max(0, session.caret - selected.length),
    end: session.caret,
  };
}

export function onCompositionEnd(
  session: EditSession,
  event: CompositionEvent,
): void {
  session.composing = false;

  if (!session.missedRender) {
    return;
  }

  session.missedRender = false;
  const { text, start, end: selectionEnd } = session.composeFrom;

  // Empty data is a cancelled composition, which browsers undo in full.
  if (event.data) {
    session.typed =
      text.slice(0, start) + event.data + text.slice(selectionEnd);
    session.caret = start + event.data.length;
  } else {
    session.typed = text;
    session.caret = selectionEnd;
  }

  restoreTyped(session);
}

export function onKeyDown(session: EditSession, event: KeyboardEvent): void {
  // Enter while composing picks an IME candidate.
  if (event.isComposing) {
    return;
  }

  // The text is one line, so Enter saves.
  if (event.key === "Enter") {
    event.preventDefault();
    session.element.blur();
    session.onEnter();

    return;
  }

  if (event.key === "Escape") {
    event.preventDefault();
    session.cancelled = true;
    session.element.blur();
  }
}

export function onPaste(session: EditSession, event: ClipboardEvent): void {
  const text = event.clipboardData?.getData("text/plain") || "";

  // A one-line paste goes through the browser, so undo still covers it.
  if (!/[\r\n\t]/u.test(text)) {
    return;
  }

  event.preventDefault();
  const { ownerDocument } = session.element;
  const selection = ownerDocument.getSelection();

  if (!selection || selection.rangeCount === 0) {
    return;
  }

  // Newlines to spaces: `textContent` drops line breaks and glues the words.
  const pasted = ownerDocument.createTextNode(text.replaceAll(/\s+/gu, " "));

  const range = selection.getRangeAt(0);
  range.deleteContents();
  range.insertNode(pasted);
  range.setStartAfter(pasted);
  range.collapse(true);
  selection.removeAllRanges();
  selection.addRange(range);
  session.staleUndo = true;
  // A DOM insert fires no `input` event.
  onInput(session);
}
