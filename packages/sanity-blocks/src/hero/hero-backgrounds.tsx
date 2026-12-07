import { lazy } from "react";
import type { JSX, Ref } from "react";

import { muxMp4Url, muxPlaybackId } from "../internal/mux";
import type { DeliveryRung } from "./delivery-rung";
import { pickSources } from "./hero-video-sources";
import type { HeroVideoVariant } from "./hero-video-sources";
import { mediaTypeOf } from "./media-type";

/**
 * Loaded on demand: a static import would ship hls.js and mux-embed
 * (194 KB gzip, measured) to every route through the client-side page builder,
 * video or no video. `lazy` fetches it the first time `MuxBackground` renders,
 * and `HeroVideo` only renders in the browser, so the server never imports it.
 * It also means a hero set to `sanity` never pays for the player — which is
 * what makes the two delivery paths comparable on the same site.
 */
const MuxVideo = lazy(async () => import("@mux/mux-video-react"));

export type BackgroundProps = Readonly<{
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

export function HeroBackground(props: BackgroundProps): JSX.Element | null {
  const mediaType = mediaTypeOf(props.variant);

  if (mediaType === "mux") {
    return <MuxBackground {...props} />;
  }

  if (mediaType === "mux-mp4") {
    return <MuxMp4Background {...props} />;
  }

  return <FileBackground {...props} />;
}
