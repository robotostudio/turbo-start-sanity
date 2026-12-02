/**
 * The three delivery paths a hero background can take.
 *
 * `mux` is the adaptive HLS ladder, which needs hls.js to drive it. `mux-mp4`
 * is the same asset served as one progressive file, which needs no player at
 * all but only exists where static renditions were enabled. `sanity` is the
 * hand-encoded set on the asset CDN.
 */
export const HERO_MEDIA_TYPES = ["mux", "mux-mp4", "sanity"] as const;

/** The one list of paths: the type, the Studio radio and `pickMediaType`. */
export type HeroMediaType = (typeof HERO_MEDIA_TYPES)[number];

/**
 * What a blank `mediaType` means, shared by the renderer and the Studio.
 *
 * An explicit path wins. Otherwise the variant's own content decides: Mux when
 * it carries a Mux video, the uploaded files when not. Nothing infers to
 * `mux-mp4`, because static renditions are opt-in per asset.
 *
 * Imports nothing, so the Studio schema can use it without pulling in
 * `next-sanity` or the Mux player graph. Each caller decides what "carries a
 * Mux video" means from what it can see: the renderer has the resolved
 * playback id, the Studio only the asset reference.
 */
export function pickMediaType(
  explicit: unknown,
  hasMux: boolean,
): HeroMediaType {
  if (HERO_MEDIA_TYPES.includes(explicit as HeroMediaType)) {
    return explicit as HeroMediaType;
  }

  return hasMux ? "mux" : "sanity";
}
