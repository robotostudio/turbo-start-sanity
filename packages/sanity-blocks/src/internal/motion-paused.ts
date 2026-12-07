/** What the visitor last pressed. `null` until they press anything. */
export type MotionChoice = "paused" | "playing" | null;

/**
 * Whether motion is stopped. A press wins; until then reduced motion decides,
 * and an unknown preference (the first render, before `matchMedia` is read)
 * counts as reduced, so nothing starts moving only to stop a frame later.
 */
export function isMotionPaused(
  choice: MotionChoice,
  prefersReducedMotion: boolean | undefined,
): boolean {
  if (choice) {
    return choice === "paused";
  }

  return prefersReducedMotion !== false;
}
