import { stegaClean } from "next-sanity";

import { muxPlaybackId } from "../internal/mux";
import type { MuxVideoData } from "../internal/mux";
import { pickMediaType } from "./pick-media-type";
import type { HeroMediaType } from "./pick-media-type";

export type { HeroMediaType } from "./pick-media-type";

/**
 * The shape `mediaTypeOf` reads. Structural on purpose: the rendered hero's
 * variant and the Markdown serializer's both satisfy it without either
 * importing the other.
 */
export interface HeroMediaSelection {
  mediaType?: string | null;
  mux?: MuxVideoData | null;
}

/**
 * The selected path, inferred when unset.
 *
 * `mediaType` arrived after the documents did, so a missing value is the
 * common case rather than the broken one: read what the variant actually
 * carries instead of defaulting, or every hero authored before the toggle
 * would go blank.
 *
 * Deliberately kept out of `hero-video`, which is a client module that pulls
 * in the Mux player graph — the Markdown route needs this answer too, and must
 * not pay for hls.js to get it.
 */
export function mediaTypeOf(
  variant?: HeroMediaSelection | null,
): HeroMediaType {
  return pickMediaType(
    stegaClean(variant?.mediaType),
    Boolean(muxPlaybackId(variant?.mux)),
  );
}

/** Whether this path plays a Mux asset, however it is delivered. */
export function isMuxPath(type: HeroMediaType): boolean {
  return type === "mux" || type === "mux-mp4";
}
