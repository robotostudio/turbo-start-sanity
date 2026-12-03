import type { SanityImageData } from "@workspace/sanity-blocks/internal/sanity-image";

import {
  aspectRatioFromId,
  normalizedLogoHeight,
} from "../internal/logo-height";
import { LogoLinkCell } from "../internal/logo-link-cell";
import { resolveAssetId } from "../internal/sanity-image-asset";
import { MarqueeTrack } from "./marquee-track";

export interface LogoCloudLogo {
  _key: string;
  href?: string | null;
  image?: SanityImageData | null;
  openInNewTab?: boolean | null;
}

export interface LogoCloudProps {
  logos?: LogoCloudLogo[] | null;
}

const LOGO_HEIGHT = { base: 28, min: 24, max: 32 } as const;

function Logo({ logo }: Readonly<{ logo: LogoCloudLogo }>) {
  return (
    <LogoLinkCell
      cellClassName="flex shrink-0 items-center justify-center"
      height={80}
      href={logo.href}
      image={logo.image}
      imageClassName="w-auto object-contain"
      imageStyle={{ height: normalizedLogoHeight(logo.image, LOGO_HEIGHT) }}
      openInNewTab={logo.openInNewTab}
      width={240}
    />
  );
}

const CYCLE_CLASS = "flex shrink-0 items-center gap-12 pr-12";

// Each cycle must be at least as wide as the viewport, or the loop shows a gap
// before the copy slides in. 2560px covers 1440p and 4K at 150%.
const MAX_VIEWPORT_WIDTH = 2560;
// The cycle's `gap-12 pr-12`: 48px after each logo.
const LOGO_GAP = 48;
// The old floor: 20 logos per cycle. Kept as a ceiling, so the cap never
// renders more than before.
const MAX_LOGOS_PER_CYCLE = 20;

// An id with no dimensions counts as a square at the smallest height: the
// narrowest guess, so the cycle errs towards an extra repeat, not a gap.
function estimatedLogoWidth(logo: LogoCloudLogo) {
  const aspectRatio = aspectRatioFromId(logo.image);
  if (!aspectRatio) {
    return LOGO_HEIGHT.min;
  }
  return normalizedLogoHeight(logo.image, LOGO_HEIGHT) * aspectRatio;
}

// How many times the logo list repeats in one cycle, so the cycle spans the
// widest viewport the marquee is built for.
export function logoCloudRepeats(logos: LogoCloudLogo[]) {
  // A logo with no usable asset renders nothing, so it adds no width.
  const cycleWidth = logos
    .filter((logo) => resolveAssetId(logo.image))
    .reduce((total, logo) => total + estimatedLogoWidth(logo) + LOGO_GAP, 0);
  const toFillViewport = Math.ceil(MAX_VIEWPORT_WIDTH / cycleWidth);
  const toReachOldFloor = Math.ceil(MAX_LOGOS_PER_CYCLE / logos.length);
  return Math.max(1, Math.min(toFillViewport, toReachOldFloor));
}

export function LogoCloud({ logos }: Readonly<LogoCloudProps>) {
  if (!(Array.isArray(logos) && logos.length > 0)) {
    return null;
  }

  const repeats = logoCloudRepeats(logos);
  const loopLogos = Array.from({ length: repeats }, () => logos).flat();
  const fillerCycles = Math.max(0, repeats - 1);

  return (
    <MarqueeTrack durationSeconds={repeats * 35}>
      <div className={CYCLE_CLASS}>
        {logos.map((logo) => (
          <Logo key={logo._key} logo={logo} />
        ))}
      </div>
      {Array.from({ length: fillerCycles }, (_, cycle) => (
        <div
          aria-hidden="true"
          className={CYCLE_CLASS}
          inert
          key={`fill-${cycle}`}
        >
          {logos.map((logo) => (
            <Logo key={`fill-${cycle}-${logo._key}`} logo={logo} />
          ))}
        </div>
      ))}
      <div aria-hidden="true" className={CYCLE_CLASS} inert>
        {loopLogos.map((logo, index) => (
          <Logo key={`dup-${logo._key}-${index}`} logo={logo} />
        ))}
      </div>
    </MarqueeTrack>
  );
}
