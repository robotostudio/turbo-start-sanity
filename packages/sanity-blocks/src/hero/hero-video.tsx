"use client";

import type { SanityImageData } from "@workspace/sanity-blocks/internal/sanity-image";
import { cn } from "@workspace/tailwind-config/utils";
import { useMediaQuery } from "@workspace/ui/hooks/use-media-query";
import { stegaClean } from "next-sanity";
import { useTheme } from "next-themes";
import {
  lazy,
  type Ref,
  use,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { browser } from "react-dom";

import {
  isMotionPaused,
  type MotionChoice,
  MotionToggle,
} from "../internal/motion-toggle";
import { type MuxVideoData, muxMp4Url, muxPlaybackId } from "../internal/mux";
import { isMuxPath, mediaTypeOf } from "./media-type";

/**
 * Loaded on demand: a static import would ship hls.js and mux-embed
 * (194 KB gzip, measured) to every route through the client-side page builder,
 * video or no video. `lazy` fetches it the first time `MuxBackground` renders,
 * and `HeroVideo` only renders in the browser, so the server never imports it.
 * It also means a hero set to `sanity` never pays for the player — which is
 * what makes the two delivery paths comparable on the same site.
 */
const MuxVideo = lazy(() => import("@mux/mux-video-react"));

export interface HeroVideoVariant {
  /** Which path renders. Absent on anything authored before the toggle. */
  mediaType?: string | null;
  mux?: MuxVideoData | null;
  /** Full-resolution HEVC for Safari, which decodes AV1 only on recent chips. */
  hevc?: string | null;
  /** Phone-sized clips. Optional — the desktop set is used when absent. */
  mobileWebm?: string | null;
  poster?: SanityImageData | null;
  webm?: string | null;
}

export interface HeroVideoData {
  light?: HeroVideoVariant | null;
  dark?: HeroVideoVariant | null;
}

/** Shared by both elements, so the two paths differ only in how bytes arrive. */
const BACKGROUND_CLASS =
  "pointer-events-none size-full object-cover object-[50%_45%] transition-opacity duration-700 ease-out";

/**
 * Identifies the clip on screen. A theme toggle mounts a fresh element, so
 * readiness has to expire with the source it was earned for.
 */
function sourceKeyOf(variant?: HeroVideoVariant | null): string | null {
  if (isMuxPath(mediaTypeOf(variant))) {
    return muxPlaybackId(variant?.mux);
  }
  return (
    stegaClean(variant?.webm ?? variant?.hevc ?? variant?.mobileWebm) ?? null
  );
}

/** The resolutions every path picks between. */
export type DeliveryRung = "1080p" | "720p" | "480p";

type Connection = { effectiveType?: string; saveData?: boolean };

/**
 * The rendition for this screen and connection.
 *
 * Split from the globals so it is testable: `deliveryRung` reads them, this
 * decides. `saveData` and `effectiveType` are Chromium-only, so Safari and
 * Firefox fall through to the width, which is the answer they had before.
 */
export function rungFor(width: number, connection?: Connection): DeliveryRung {
  if (
    connection?.saveData ||
    /(^|-)2g$/.test(connection?.effectiveType ?? "")
  ) {
    return "480p";
  }
  return width >= 1280 ? "1080p" : "720p";
}

/**
 * Read once per mount, as a `useState` initializer in `useHeroMotion`, and
 * passed down. Deliberately not reactive: `key` is the source URL, so
 * re-picking on a resize would remount the element and re-download the clip,
 * worse than leaving an already-buffered loop alone. The toggle re-renders
 * `HeroVideo`, so reading it during render would re-pick on the next press.
 */
function deliveryRung(): DeliveryRung {
  const { connection } = navigator as Navigator & { connection?: Connection };
  return rungFor(window.innerWidth, connection);
}

/**
 * The clips for this viewport. Only the WebM has a smaller version; anything
 * that cannot decode it drops to the desktop HEVC, still the smallest file in
 * the set.
 */
function pickSources(variant: HeroVideoVariant | null, rung: DeliveryRung) {
  // Only two encodes exist, so anything below the desktop rung takes the
  // smaller one — including a wide screen on a metered connection.
  const webm =
    rung === "1080p" ? variant?.webm : (variant?.mobileWebm ?? variant?.webm);
  return {
    hevc: stegaClean(variant?.hevc) ?? undefined,
    webm: stegaClean(webm) ?? undefined,
  };
}

/**
 * Whether this variant renders a clip at this rung, matching what the
 * background elements render: a set holding only `mobileWebm` plays nothing on
 * the desktop rung, so it gets no toggle there and the light variant stands in.
 */
export function playsOn(
  variant: HeroVideoVariant | null | undefined,
  rung: DeliveryRung
): boolean {
  if (!variant) {
    return false;
  }
  if (isMuxPath(mediaTypeOf(variant))) {
    return Boolean(muxPlaybackId(variant.mux));
  }
  const sources = pickSources(variant, rung);
  return Boolean(sources.webm || sources.hevc);
}

type BackgroundProps = Readonly<{
  autoPlay: boolean;
  className?: string;
  onReady: () => void;
  ref: Ref<HTMLVideoElement>;
  rung: DeliveryRung;
  variant: HeroVideoVariant;
}>;

/** Mux: one upload, an adaptive ladder, and hls.js to drive it. */
function MuxBackground({
  autoPlay,
  className,
  onReady,
  ref,
  rung,
  variant,
}: BackgroundProps) {
  const playbackId = muxPlaybackId(variant.mux);
  if (!playbackId) {
    return null;
  }

  // `maxResolution` bottoms out at 720p, so a thin link gets the ladder
  // instead: releasing `desc` lets ABR settle on 480p or 270p itself. Pinning
  // the top rung is right everywhere else, since a short loop replays from
  // buffer and so never steps up on its own.
  const thin = rung === "480p";

  return (
    <MuxVideo
      aria-hidden
      autoPlay={autoPlay}
      className={className}
      // `pointer-events-none` is what keeps this decorative: without it a
      // right-click offers Chrome's "Show controls", which sticks per-site and
      // paints a transport bar over the hero. These two drop picture-in-picture
      // and casting from that menu.
      disablePictureInPicture
      disableRemotePlayback
      // The hero autoplays, so Mux Data would beacon and set a year-long
      // cookie on every visit, ahead of any consent gate. Drop this and set
      // `envKey` to opt back in.
      disableTracking
      key={playbackId}
      loop
      maxResolution={thin ? "720p" : rung}
      muted
      onCanPlay={onReady}
      playbackId={playbackId}
      playsInline
      preload="auto"
      ref={ref}
      renditionOrder={thin ? undefined : "desc"}
      streamType="on-demand"
      tabIndex={-1}
    />
  );
}

/**
 * Mux, delivered as one progressive MP4 instead of an adaptive ladder.
 *
 * The point of this path is what it does *not* load: no hls.js, no mux-embed,
 * no master and rendition manifests. It is a bare `<video>` pointed at Mux's
 * origin, so the browser starts fetching the moment the element mounts, the
 * same way the Sanity path does.
 *
 * The trade is that the rendition is chosen here rather than by ABR, so a slow
 * link gets no step-down — it just buffers. Resolution follows the viewport,
 * matching what the hand-encoded set does across the same breakpoint.
 */
function MuxMp4Background({
  autoPlay,
  className,
  onReady,
  ref,
  rung,
  variant,
}: BackgroundProps) {
  const playbackId = muxPlaybackId(variant.mux);
  const src = muxMp4Url(playbackId, rung);
  if (!src) {
    return null;
  }

  return (
    <video
      aria-hidden="true"
      autoPlay={autoPlay}
      className={className}
      disablePictureInPicture
      disableRemotePlayback
      key={src}
      loop
      muted
      onCanPlay={onReady}
      playsInline
      preload="auto"
      ref={ref}
      src={src}
      tabIndex={-1}
    />
  );
}

/** Sanity: the hand-encoded set, served straight off the asset CDN. */
function FileBackground({
  autoPlay,
  className,
  onReady,
  ref,
  rung,
  variant,
}: BackgroundProps) {
  const sources = pickSources(variant, rung);
  if (!(sources.webm || sources.hevc)) {
    return null;
  }

  return (
    <video
      aria-hidden="true"
      autoPlay={autoPlay}
      className={className}
      disablePictureInPicture
      disableRemotePlayback
      key={sources.webm ?? sources.hevc}
      loop
      muted
      onCanPlay={onReady}
      playsInline
      preload="auto"
      ref={ref}
      tabIndex={-1}
    >
      {sources.webm && (
        <source src={sources.webm} type='video/webm; codecs="av01.0.05M.08"' />
      )}
      {/*
        The codec string is required, not decoration: as plain `video/mp4`
        every browser would accept this and then fail to decode it, since
        <source> selection is by type alone.
      */}
      {sources.hevc && (
        <source src={sources.hevc} type='video/mp4; codecs="hvc1"' />
      )}
    </video>
  );
}

/** Where the visitor's last press is kept, so a pause survives a reload. */
const MOTION_STORAGE_KEY = "hero-video-motion";

/** Storage can throw (blocked cookies, private mode), and then nothing is kept. */
function readStoredChoice(): MotionChoice {
  try {
    const stored = globalThis.localStorage?.getItem(MOTION_STORAGE_KEY);
    return stored === "paused" || stored === "playing" ? stored : null;
  } catch {
    return null;
  }
}

function storeChoice(choice: Exclude<MotionChoice, null>) {
  try {
    globalThis.localStorage?.setItem(MOTION_STORAGE_KEY, choice);
  } catch {
    // Nothing kept: the toggle still works for this page view.
  }
}

/**
 * The visitor's choice, shared by every hero video and toggle on the page:
 * the toggle renders outside the hero's scroll blur, so it cannot sit in the
 * video's own state. Read from storage on first use, in the browser only.
 */
let currentChoice: MotionChoice | undefined;
const choiceListeners = new Set<() => void>();

function getChoice(): MotionChoice {
  if (currentChoice === undefined) {
    currentChoice = readStoredChoice();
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

function setChoice(choice: Exclude<MotionChoice, null>) {
  storeChoice(choice);
  publishChoice(choice);
}

/**
 * Plays the clip, and if the browser refuses (a power saver, say), shows the
 * toggle as paused so its first press is "play", a gesture that is allowed.
 * Not stored: the next visit tries to autoplay again. Only a refusal counts;
 * an `AbortError` is a pause or a new source cutting the request short.
 */
function playOrShowPaused(element: HTMLVideoElement) {
  element.play().catch((error: unknown) => {
    if (error instanceof DOMException && error.name === "NotAllowedError") {
      publishChoice("paused");
    }
  });
}

function subscribeToChoice(listener: () => void) {
  choiceListeners.add(listener);
  return () => {
    choiceListeners.delete(listener);
  };
}

/**
 * The variant on screen and whether it is paused. Both components render only
 * in the browser (`use(browser())`), so the stored choice is read directly.
 */
function useHeroMotion(video?: HeroVideoData | null) {
  use(browser());
  const { resolvedTheme } = useTheme();
  const prefersReducedMotion = useMediaQuery(
    "(prefers-reduced-motion: reduce)"
  );
  const choice = useSyncExternalStore(subscribeToChoice, getChoice, getChoice);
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
}: Readonly<{ className?: string; video?: HeroVideoData | null }>) {
  const { paused, rung, variant } = useHeroMotion(video);
  // Latched: once a clip has played, pausing keeps the element, so play
  // resumes from the same frame instead of refetching from the start.
  const [started, setStarted] = useState(false);
  if (!(paused || started)) {
    setStarted(true);
  }
  const videoRef = useRef<HTMLVideoElement>(null);
  // The clip that decoded a frame, not a boolean: a theme toggle mounts a
  // fresh element, so readiness expires with the source it was earned for.
  const [readyKey, setReadyKey] = useState<string | null>(null);
  const sourceKey = sourceKeyOf(variant);

  // `autoPlay` covers a fresh element; this covers the one already on screen.
  useEffect(() => {
    const element = videoRef.current;
    if (!element) {
      return;
    }
    if (paused) {
      element.pause();
      return;
    }
    playOrShowPaused(element);
  }, [paused]);

  if (!(variant && started)) {
    return null;
  }

  const shared = cn(
    BACKGROUND_CLASS,
    readyKey === sourceKey ? "opacity-100" : "opacity-0",
    className
  );
  const onReady = () => {
    setReadyKey(sourceKey);
    // The lazy Mux element attaches its ref after the effect above has run,
    // so a refused `autoPlay` there is caught here instead.
    const element = videoRef.current;
    if (element?.paused && !paused) {
      playOrShowPaused(element);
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
}: Readonly<{ video?: HeroVideoData | null }>) {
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

function HeroBackground(props: BackgroundProps) {
  switch (mediaTypeOf(props.variant)) {
    case "mux":
      return <MuxBackground {...props} />;
    case "mux-mp4":
      return <MuxMp4Background {...props} />;
    default:
      return <FileBackground {...props} />;
  }
}
