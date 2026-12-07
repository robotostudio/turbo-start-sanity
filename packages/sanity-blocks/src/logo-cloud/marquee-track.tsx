"use client";

import type { JSX, ReactNode } from "react";
import { Fragment, useRef, useState } from "react";

import { MotionToggle } from "../internal/motion-toggle";

const HOVER_PLAYBACK_RATE = 0.6;

const CYCLE_CLASS = "flex shrink-0 items-center gap-12 pr-12";

// Reduced motion: the first list wraps into centred rows so every logo is on
// screen (a frozen `w-max` track would hide the overflow but keep its links
// tabbable), and the copies, which exist only for the loop, drop out.
const FIRST_CYCLE_CLASS = `${CYCLE_CLASS} motion-reduce:w-full motion-reduce:shrink motion-reduce:flex-wrap motion-reduce:justify-center motion-reduce:gap-y-6 motion-reduce:px-6`;

const COPY_CLASS = `${CYCLE_CLASS} motion-reduce:hidden`;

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
//
// The pause toggle (WCAG 2.2.2) sets `data-paused`, and CSS stops the
// animation where it is. Under reduced motion nothing moves, so the toggle is
// hidden with the motion.
export function MarqueeTrack({
  cycle,
  durationSeconds,
  repeats,
}: Readonly<{
  cycle: ReactNode;
  durationSeconds: number;
  repeats: number;
}>): JSX.Element {
  const trackRef = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);

  const setPlaybackRate = (rate: number) => {
    for (const animation of trackRef.current?.getAnimations() ?? []) {
      animation.playbackRate = rate;
    }
  };

  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- hover only slows the marquee; keyboard focus pauses it through `focus-within`, and the toggle stops it.
    <section
      aria-label="Logo cloud"
      className="grid grid-cols-[minmax(0,1fr)_auto] items-center bg-accent-green py-6"
      onMouseEnter={() => setPlaybackRate(HOVER_PLAYBACK_RATE)}
      onMouseLeave={() => setPlaybackRate(1)}
    >
      <div className="overflow-hidden">
        <div
          className="flex w-max animate-marquee items-center focus-within:[animation-play-state:paused] data-paused:[animation-play-state:paused] motion-reduce:w-full motion-reduce:animate-none"
          data-paused={paused || undefined}
          ref={trackRef}
          style={{ animationDuration: `${durationSeconds}s` }}
        >
          <div className={FIRST_CYCLE_CLASS}>{cycle}</div>
          {Array.from({ length: repeats - 1 }, (_, index) => (
            <div aria-hidden="true" className={COPY_CLASS} inert key={index}>
              {cycle}
            </div>
          ))}
          <div aria-hidden="true" className={COPY_CLASS} inert>
            {repeat(repeats, cycle)}
          </div>
        </div>
      </div>
      <MotionToggle
        className="mr-4 ml-2 focus-visible:ring-accent-green-foreground focus-visible:ring-offset-accent-green motion-reduce:hidden md:mr-6"
        label="Pause scrolling logos"
        onToggle={() => setPaused(!paused)}
        paused={paused}
      />
    </section>
  );
}
