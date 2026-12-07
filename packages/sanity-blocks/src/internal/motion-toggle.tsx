"use client";

import { cn } from "@workspace/tailwind-config/utils";
import { Pause, Play } from "lucide-react";
import type { JSX } from "react";

/**
 * The WCAG 2.2.2 control for motion that plays on its own. The name stays
 * "Pause …" in both states and `aria-pressed` carries the state, so a screen
 * reader hears "Pause background video, toggle button, pressed".
 *
 * The focus ring is two-tone, a foreground ring on a background-coloured gap,
 * so it keeps 3:1 against its neighbour over any video frame (WCAG 1.4.11).
 */
export function MotionToggle({
  className,
  label,
  onToggle,
  paused,
}: Readonly<{
  className?: string;
  label: string;
  onToggle: () => void;
  paused: boolean;
}>): JSX.Element {
  const Icon = paused ? Play : Pause;

  return (
    <button
      aria-label={label}
      aria-pressed={paused}
      className={cn(
        "grid size-10 place-items-center rounded-full bg-background/80 text-foreground backdrop-blur transition-colors duration-150 ease-out outline-none hover:bg-background focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-background motion-reduce:transition-none",
        className,
      )}
      onClick={onToggle}
      type="button"
    >
      <Icon aria-hidden="true" className="size-4 fill-current" />
    </button>
  );
}
