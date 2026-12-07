import type { MotionChoice } from "../internal/motion-paused";

/** Where the visitor's last press is kept, so a pause survives a reload. */
const MOTION_STORAGE_KEY = "hero-video-motion";

/** Storage can throw (blocked cookies, private mode), and then nothing is kept. */
function readStoredChoice(): MotionChoice {
  try {
    const stored = globalThis.localStorage.getItem(MOTION_STORAGE_KEY);

    return stored === "paused" || stored === "playing" ? stored : null;
  } catch {
    return null;
  }
}

function storeChoice(choice: Exclude<MotionChoice, null>) {
  try {
    globalThis.localStorage.setItem(MOTION_STORAGE_KEY, choice);
  } catch {
    // Nothing kept: the toggle still works for this page view.
  }
}

/**
 * The visitor's choice, shared by every hero video and toggle on the page:
 * the toggle renders outside the hero's scroll blur, so it cannot sit in the
 * video's own state. Read from storage on first use, in the browser only.
 */
let currentChoice: MotionChoice = null;

let choiceLoaded = false;

const choiceListeners = new Set<() => void>();

export function getChoice(): MotionChoice {
  if (!choiceLoaded) {
    currentChoice = readStoredChoice();
    choiceLoaded = true;
  }

  return currentChoice;
}

/** Shows a state on every toggle without keeping it for the next visit. */
function publishChoice(choice: Exclude<MotionChoice, null>) {
  currentChoice = choice;

  for (const listener of choiceListeners) {
    listener();
  }
}

export function setChoice(choice: Exclude<MotionChoice, null>): void {
  storeChoice(choice);
  publishChoice(choice);
}

/**
 * Plays the clip, and if the browser refuses (a power saver, say), shows the
 * toggle as paused so its first press is "play", a gesture that is allowed.
 * Not stored: the next visit tries to autoplay again. Only a refusal counts;
 * an `AbortError` is a pause or a new source cutting the request short.
 */
export async function playOrShowPaused(
  element: HTMLVideoElement,
): Promise<void> {
  try {
    await element.play();
  } catch (error) {
    if (error instanceof DOMException && error.name === "NotAllowedError") {
      publishChoice("paused");
    }
  }
}

export function subscribeToChoice(listener: () => void): () => void {
  choiceListeners.add(listener);

  return () => {
    choiceListeners.delete(listener);
  };
}
