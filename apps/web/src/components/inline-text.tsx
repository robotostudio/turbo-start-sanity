"use client";

import { at, set } from "@sanity/mutate";
import { useDocuments } from "@sanity/visual-editing/react";
import type { OverlayComponentProps } from "@sanity/visual-editing/react";
import { Logger } from "@workspace/logger";
import { useEffect } from "react";

import {
  onBeforeInput,
  onCompositionEnd,
  onCompositionStart,
  onInput,
  onKeyDown,
  onPaste,
  onSelectionChange,
} from "@/components/inline-text-input";
import {
  createSession,
  onBlur,
  placeCaret,
  show,
} from "@/components/inline-text-session";

const logger = new Logger("inline-text");

const EDIT_ATTR = "data-inline-edit";

/** The macOS, Windows and Chrome default; a slower system setting replays the
 * first click early, ending the edit unsaved. The next double-click then works. */
const DOUBLE_CLICK_MS = 500;

/** A Portable Text span's text: its own plain string, so its words are typeable. */
const SPAN_TEXT = /\.children\[_key=="[^"]+"\]\.text$/u;

/**
 * Opt-in: a flagged element, or a Portable Text span whose element holds only
 * its text. Never inside a click target, whose handler the click capture would
 * swallow. Only flag `string` fields: a multi-line `text` field looks the same.
 */
// oxlint-disable-next-line react/only-export-components -- the overlay resolver imports this gate with the component it gates, and CLAUDE.md documents both in this file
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

/**
 * Makes `element` editable until blur, then saves once. Saving mid-edit would
 * re-render the text under the caret. Imperative, because the overlay
 * component unmounts as soon as the pointer leaves.
 */
function startEditing(
  element: HTMLElement,
  save: (text: string) => boolean,
  onEnter: () => void,
) {
  const own = element.firstChild;

  if (!(own instanceof Text)) {
    return;
  }

  const session = createSession(element, own, save, onEnter);

  // Plain text only: Cmd+B/I and rich drops would add formatting no save keeps.
  element.contentEditable = "plaintext-only";
  element.spellcheck = false;
  // The site's global `:focus-visible` ring would outline the text mid-edit.
  element.style.outline = "none";
  show(session, session.typed);
  const { signal } = session.listeners;
  const on = { signal };
  element.addEventListener("beforeinput", (e) => onBeforeInput(session, e), on);
  element.addEventListener("input", () => onInput(session), on);
  element.addEventListener("keydown", (e) => onKeyDown(session, e), on);
  element.addEventListener("paste", (e) => onPaste(session, e), on);
  element.addEventListener(
    "compositionstart",
    () => onCompositionStart(session),
    on,
  );
  element.addEventListener(
    "compositionend",
    (e) => onCompositionEnd(session, e),
    on,
  );
  element.addEventListener("blur", () => onBlur(session), on);
  element.ownerDocument.addEventListener(
    "selectionchange",
    () => onSelectionChange(session),
    on,
  );
  session.observer.observe(element, {
    characterData: true,
    childList: true,
    subtree: true,
  });

  element.focus();
  placeCaret(element, session.caret);
}

/** A single click, held until it is clearly not half of a double-click. */
interface HeldClick {
  cancel: () => void;
  hold: () => void;
  isHeld: () => boolean;
  openInStudio: () => void;
}

function holdClicks(target: HTMLElement): HeldClick {
  let pendingClick: ReturnType<typeof setTimeout> | null = null;

  const cancel = () => {
    if (pendingClick) {
      clearTimeout(pendingClick);
    }

    pendingClick = null;
  };

  // A synthetic click passes the capture below and reaches the overlay,
  // which opens this field in the Studio. The overlay only honours a click
  // on its hovered element, so hover it for the duration of the click.
  const openInStudio = () => {
    cancel();

    for (const type of ["mouseenter", "click", "mouseleave"]) {
      target.dispatchEvent(new MouseEvent(type, { bubbles: type === "click" }));
    }
  };

  return {
    cancel,
    hold: () => {
      pendingClick = setTimeout(openInStudio, DOUBLE_CLICK_MS);
    },
    isHeld: () => Boolean(pendingClick),
    openInStudio,
  };
}

function armDoubleClick(
  target: HTMLElement,
  clicks: HeldClick,
  save: (text: string) => boolean,
  signal: AbortSignal,
) {
  const onDoubleClick = (event: Event) => {
    clicks.cancel();

    // The overlay remounts this on every hover, so a session may be running.
    if (target.isContentEditable) {
      return;
    }

    event.preventDefault();
    startEditing(target, save, clicks.openInStudio);
  };

  target.addEventListener("dblclick", onDoubleClick, { signal });
}

function armClickCapture(
  target: HTMLElement,
  clicks: HeldClick,
  signal: AbortSignal,
) {
  // The overlay unmounts this component on leave, taking the timer with it.
  const onLeaveCapture = (event: MouseEvent) => {
    if (event.isTrusted && event.target === target && clicks.isHeld()) {
      clicks.openInStudio();
    }
  };

  // The Studio focuses its input when a click opens the field, which ends
  // an edit mid-word. So no real click reaches the overlay: a single click
  // is replayed once it is clearly not a double-click, and a double-click
  // opens the field after Enter instead.
  const onClickCapture = (event: MouseEvent) => {
    if (
      !event.isTrusted ||
      !(event.target instanceof Node && target.contains(event.target))
    ) {
      return;
    }

    event.stopPropagation();
    clicks.cancel();

    if (!target.isContentEditable) {
      clicks.hold();
    }
  };

  const view = target.ownerDocument.defaultView;
  view?.addEventListener("click", onClickCapture, { capture: true, signal });
  view?.addEventListener("mouseleave", onLeaveCapture, {
    capture: true,
    signal,
  });
}

/** Arms double-click to type on `target`, and returns the cleanup. */
function armInlineText(
  target: HTMLElement,
  save: (text: string) => boolean,
): () => void {
  const clicks = holdClicks(target);
  const listeners = new AbortController();
  const { signal } = listeners;
  armDoubleClick(target, clicks, save, signal);
  // Before the overlay's schema handshake mounts this, a double-click falls
  // through to stock click-to-edit; the text cursor marks it armed.
  const { cursor } = target.style;
  target.style.cursor = "text";
  armClickCapture(target, clicks, signal);

  return () => {
    clicks.cancel();
    listeners.abort();
    target.style.cursor = cursor;
  };
}

/**
 * Double-click to type into the text; renders nothing. Writes to the overlay
 * node's own `id` and `path`, so text from a referenced document saves there.
 */
export function InlineText({ element, node }: OverlayComponentProps): null {
  const { getDocument } = useDocuments();
  const { id, path } = node;

  useEffect(() => {
    if (!(element instanceof HTMLElement)) {
      return;
    }

    // oxlint-disable-next-line typescript/consistent-return -- a React effect returns a cleanup only once it subscribes; the bare early `return` is React's "nothing to clean up"
    return armInlineText(element, (text) => {
      // `getDocument` can throw for an untracked id.
      try {
        getDocument(id).patch([at(path, set(text))]);

        return true;
      } catch (error) {
        logger.error(`patch failed for ${path}`, error);

        return false;
      }
    });
  }, [element, id, path, getDocument]);

  return null;
}
