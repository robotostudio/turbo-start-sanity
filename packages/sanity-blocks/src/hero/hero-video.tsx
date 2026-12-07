"use client";

import { cn } from "@workspace/tailwind-config/utils";
import { useMediaQuery } from "@workspace/ui/hooks/use-media-query";
import { useTheme } from "next-themes";
import { use, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { JSX } from "react";
import { browser } from "react-dom";

import { isMotionPaused } from "../internal/motion-paused";
import { MotionToggle } from "../internal/motion-toggle";
import { HeroBackground } from "./hero-backgrounds";
import { deliveryRung, playsOn, sourceKeyOf } from "./hero-video-sources";
import type { HeroVideoData } from "./hero-video-sources";
import {
  getChoice,
  playOrShowPaused,
  setChoice,
  subscribeToChoice,
} from "./motion-choice";

export type { HeroVideoData, HeroVideoVariant } from "./hero-video-sources";

/** Shared by both elements, so the two paths differ only in how bytes arrive. */
const BACKGROUND_CLASS =
  "pointer-events-none size-full object-cover object-[50%_45%] transition-opacity duration-700 ease-out";

/**
 * The variant on screen and whether it is paused. Both components render only
 * in the browser (`use(browser())`), so the stored choice is read directly.
 */
function useHeroMotion(video?: HeroVideoData | null) {
  use(browser());
  const { resolvedTheme } = useTheme();

  const prefersReducedMotion = useMediaQuery(
    "(prefers-reduced-motion: reduce)",
  );

  const choice = useSyncExternalStore(subscribeToChoice, getChoice, getChoice);
  // oxlint-disable-next-line react/hook-use-state -- read once per mount and never set: see `deliveryRung`.
  const [rung] = useState(deliveryRung);

  // Dark falls back to the light variant so a single upload still works.
  const variant =
    resolvedTheme === "dark" && playsOn(video?.dark, rung)
      ? video?.dark
      : video?.light;

  return {
    paused: isMotionPaused(choice, prefersReducedMotion),
    rung,
    variant: variant && playsOn(variant, rung) ? variant : null,
  };
}

/** `autoPlay` covers a fresh element; this covers the one already on screen. */
function useVideoPlayback(paused: boolean) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const element = videoRef.current;

    if (!element) {
      return;
    }

    if (paused) {
      element.pause();

      return;
    }

    void playOrShowPaused(element);
  }, [paused]);

  return videoRef;
}

/**
 * Background video for the hero, layered over the poster.
 *
 * Renders nothing until the clip can play, then fades in, so the poster covers
 * the load. Mounting client-side is deliberate: the theme comes from
 * `next-themes` and this site has a manual toggle, so a CSS
 * `prefers-color-scheme` source would pick the wrong variant.
 *
 * Which element renders is the variant's own `mediaType`, so one page can be
 * served by Mux and another by the Sanity CDN with nothing else differing.
 *
 * `HeroVideoToggle` pauses it (WCAG 2.2.2). Reduced motion starts it paused,
 * and a clip that has never played is not mounted at all, so neither its
 * bytes nor the Mux player load until the visitor presses play.
 */
export function HeroVideo({
  className,
  video,
}: Readonly<{
  className?: string;
  video?: HeroVideoData | null;
}>): JSX.Element | null {
  const { paused, rung, variant } = useHeroMotion(video);
  // Latched: once a clip has played, pausing keeps the element, so play
  // resumes from the same frame instead of refetching from the start.
  const [started, setStarted] = useState(false);

  if (!(paused || started)) {
    setStarted(true);
  }

  const videoRef = useVideoPlayback(paused);
  // The clip that decoded a frame, not a boolean: a theme toggle mounts a
  // fresh element, so readiness expires with the source it was earned for.
  const [readyKey, setReadyKey] = useState<string | null>(null);
  const sourceKey = sourceKeyOf(variant);

  if (!(variant && started)) {
    return null;
  }

  const shared = cn(
    BACKGROUND_CLASS,
    readyKey === sourceKey ? "opacity-100" : "opacity-0",
    className,
  );

  const onReady = () => {
    setReadyKey(sourceKey);
    // The lazy Mux element attaches its ref after the effect above has run,
    // so a refused `autoPlay` there is caught here instead.
    const element = videoRef.current;

    if (element?.paused === true && !paused) {
      void playOrShowPaused(element);
    }
  };

  return (
    <HeroBackground
      autoPlay={!paused}
      className={shared}
      onReady={onReady}
      ref={videoRef}
      rung={rung}
      variant={variant}
    />
  );
}

/**
 * The hero video's pause toggle. Its own component so the hero can place it
 * outside the scroll blur, and in its own Suspense boundary, so loading the
 * lazy Mux player never hides the button that was just pressed.
 *
 * It sits 56px above the top edge of the copy panel, so it overlays the
 * banner's bottom-right corner without being clipped by it, and on wide
 * screens, where the copy scrolls up over the pinned banner, it rides up with
 * the copy and stays over the part of the clip still showing. Both banners
 * keep `min-h-36`, so it never lands under the 64px navbar.
 */
export function HeroVideoToggle({
  video,
}: Readonly<{ video?: HeroVideoData | null }>): JSX.Element | null {
  const { paused, variant } = useHeroMotion(video);

  if (!variant) {
    return null;
  }

  return (
    <MotionToggle
      className="absolute -top-14 right-4 z-10 md:right-6"
      label="Pause background video"
      onToggle={() => setChoice(paused ? "playing" : "paused")}
      paused={paused}
    />
  );
}
