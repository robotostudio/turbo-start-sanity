import {
  aspectRatioFromId,
  normalizedLogoHeight,
} from "../internal/logo-height";
import type { SanityImageData } from "../internal/sanity-image-asset";
import { resolveAssetId } from "../internal/sanity-image-asset";

export interface LogoCloudLogo {
  _key: string;
  href?: string | null;
  image?: SanityImageData | null;
  openInNewTab?: boolean | null;
}

export const LOGO_HEIGHT = { base: 28, min: 24, max: 32 } as const;

// Each cycle must be at least as wide as the viewport, or the loop shows a gap
// before the copy slides in. 5120px covers a 5K or super-ultrawide screen at
// 100%, and a 1920px screen zoomed out to 37.5%.
const MAX_VIEWPORT_WIDTH = 5120;

// The cycle's `gap-12 pr-12` in `marquee-track.tsx`: 48px after each logo.
const LOGO_GAP = 48;

// The old floor: 20 logos per cycle. Kept as a ceiling, so the cap never
// renders more than before.
const MAX_LOGOS_PER_CYCLE = 20;

// A raster logo renders its crop, so it is narrower (or shorter) than the
// asset. An SVG renders the whole original file and ignores the crop, so it
// keeps the asset's ratio. A half-filled crop is ignored, as `SanityImage`
// ignores it. 0 when the id carries no dimensions.
function croppedAspectRatio(image: SanityImageData | null | undefined): number {
  const aspectRatio = aspectRatioFromId(image) ?? 0;
  const crop = image?.crop;

  if (aspectRatio <= 0 || !crop || image.id?.endsWith("-svg") === true) {
    return aspectRatio;
  }

  const { top, bottom, left, right } = crop;

  if (![top, bottom, left, right].every(Number.isFinite)) {
    return aspectRatio;
  }

  const width = 1 - left - right;
  const height = 1 - top - bottom;

  return width > 0 && height > 0 ? (aspectRatio * width) / height : aspectRatio;
}

// An id with no dimensions counts as a square at the smallest height: the
// narrowest guess, so the cycle errs towards an extra repeat, not a gap.
function estimatedLogoWidth(logo: LogoCloudLogo): number {
  const aspectRatio = croppedAspectRatio(logo.image);

  if (aspectRatio <= 0) {
    return LOGO_HEIGHT.min;
  }

  return normalizedLogoHeight(logo.image, LOGO_HEIGHT) * aspectRatio;
}

// How many times the logo list repeats in one cycle, so the cycle spans the
// widest viewport the marquee is built for.
export function logoCloudRepeats(logos: LogoCloudLogo[]): number {
  // A logo with no usable asset renders nothing, so it adds no width.
  const cycleWidth = logos
    .filter((logo) => resolveAssetId(logo.image))
    .reduce((total, logo) => total + estimatedLogoWidth(logo) + LOGO_GAP, 0);

  const toFillViewport = Math.ceil(MAX_VIEWPORT_WIDTH / cycleWidth);
  const toReachOldFloor = Math.ceil(MAX_LOGOS_PER_CYCLE / logos.length);

  return Math.max(1, Math.min(toFillViewport, toReachOldFloor));
}
