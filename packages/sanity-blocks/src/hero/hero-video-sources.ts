import { stegaClean } from "next-sanity";

import { muxPlaybackId } from "../internal/mux";
import type { MuxVideoData } from "../internal/mux";
import type { SanityImageData } from "../internal/sanity-image";
import { rungFor } from "./delivery-rung";
import type { Connection, DeliveryRung } from "./delivery-rung";
import { isMuxPath, mediaTypeOf } from "./media-type";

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

/**
 * Identifies the clip on screen. A theme toggle mounts a fresh element, so
 * readiness has to expire with the source it was earned for.
 */
export function sourceKeyOf(variant?: HeroVideoVariant | null): string | null {
  if (isMuxPath(mediaTypeOf(variant))) {
    return muxPlaybackId(variant?.mux);
  }

  return (
    stegaClean(variant?.webm ?? variant?.hevc ?? variant?.mobileWebm) ?? null
  );
}

/**
 * Read once per mount, as a `useState` initializer in `useHeroMotion`, and
 * passed down. Deliberately not reactive: `key` is the source URL, so
 * re-picking on a resize would remount the element and re-download the clip,
 * worse than leaving an already-buffered loop alone. The toggle re-renders
 * `HeroVideo`, so reading it during render would re-pick on the next press.
 */
export function deliveryRung(): DeliveryRung {
  // SAFETY: lib.dom omits the Chromium-only Network Information API; `connection` stays optional, so other browsers read undefined.
  const { connection } = navigator as Navigator & { connection?: Connection };

  return rungFor(window.innerWidth, connection);
}

export interface VideoSources {
  hevc?: string;
  webm?: string;
}

/**
 * The clips for this viewport. Only the WebM has a smaller version; anything
 * that cannot decode it drops to the desktop HEVC, still the smallest file in
 * the set.
 */
export function pickSources(
  variant: HeroVideoVariant | null,
  rung: DeliveryRung,
): VideoSources {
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
  rung: DeliveryRung,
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
