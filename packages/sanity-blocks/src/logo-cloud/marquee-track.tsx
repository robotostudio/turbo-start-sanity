"use client";

import type { ReactNode } from "react";
import { useRef } from "react";

const HOVER_PLAYBACK_RATE = 0.6;

// Slows the marquee on hover. `playbackRate` keeps the track where it is; a
// CSS `:hover` change to `animation-duration` would make it jump, because the
// elapsed time is then read against the new duration. The logos arrive as
// server-rendered children, so only this wrapper ships as a client component.
export function MarqueeTrack({
  children,
  durationSeconds,
}: Readonly<{ children: ReactNode; durationSeconds: number }>) {
  const trackRef = useRef<HTMLDivElement>(null);

  const setPlaybackRate = (rate: number) => {
    for (const animation of trackRef.current?.getAnimations() ?? []) {
      animation.playbackRate = rate;
    }
  };

  return (
    <section
      aria-label="Logo cloud"
      className="overflow-hidden bg-accent-green py-6"
      id="logo-cloud"
      onMouseEnter={() => setPlaybackRate(HOVER_PLAYBACK_RATE)}
      onMouseLeave={() => setPlaybackRate(1)}
    >
      <div
        className="flex w-max animate-marquee items-center focus-within:[animation-play-state:paused] motion-reduce:animate-none"
        ref={trackRef}
        style={{ animationDuration: `${durationSeconds}s` }}
      >
        {children}
      </div>
    </section>
  );
}
