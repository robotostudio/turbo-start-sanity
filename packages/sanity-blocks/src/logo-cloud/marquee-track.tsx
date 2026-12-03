"use client";

import type { ReactNode } from "react";
import { Fragment, useRef } from "react";

const HOVER_PLAYBACK_RATE = 0.6;

const CYCLE_CLASS = "flex shrink-0 items-center gap-12 pr-12";

function repeat(times: number, content: ReactNode) {
  return Array.from({ length: times }, (_, index) => (
    <Fragment key={index}>{content}</Fragment>
  ));
}

// The marquee's client part. The server renders the logo list once as `cycle`;
// the copies the loop needs are repeated here, so the page payload carries one
// list, not every copy. The track is two halves of `repeats` lists each, and
// the `marquee` keyframe slides it by half, so the loop is seamless.
//
// Hover slows it with `playbackRate`, which keeps the track where it is; a CSS
// `:hover` change to `animation-duration` would make it jump, because the
// elapsed time is then read against the new duration.
export function MarqueeTrack({
  cycle,
  durationSeconds,
  repeats,
}: Readonly<{ cycle: ReactNode; durationSeconds: number; repeats: number }>) {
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
        <div className={CYCLE_CLASS}>{cycle}</div>
        {Array.from({ length: repeats - 1 }, (_, index) => (
          <div aria-hidden="true" className={CYCLE_CLASS} inert key={index}>
            {cycle}
          </div>
        ))}
        <div aria-hidden="true" className={CYCLE_CLASS} inert>
          {repeat(repeats, cycle)}
        </div>
      </div>
    </section>
  );
}
