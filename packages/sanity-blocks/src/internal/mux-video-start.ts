/**
 * How the clip starts. Reduced motion turns autoplay into the play button.
 * Until the preference is known (the server, the first render) an autoplay
 * clip shows only its poster: neither a player a reduced-motion visitor would
 * download for nothing, nor a play button everyone else would see flash.
 */
export function startOf(
  autoPlay: boolean,
  prefersReducedMotion: boolean | undefined,
): "autoplay" | "press" | "waiting" {
  if (!autoPlay || prefersReducedMotion === true) {
    return "press";
  }

  // oxlint-disable-next-line roboto/no-long-missing-check -- false is real data: undefined means the preference is not read yet.
  return prefersReducedMotion === undefined ? "waiting" : "autoplay";
}
