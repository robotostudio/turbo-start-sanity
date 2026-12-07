import type { SanityImageData } from "@workspace/sanity-blocks/internal/sanity-image";
import { SanityImage } from "@workspace/sanity-blocks/internal/sanity-image";
import { getImageDimensions } from "@workspace/sanity-blocks/internal/sanity-image-asset";
import { cn } from "@workspace/tailwind-config/utils";
import type { JSX } from "react";

import { muxPlaybackId, muxThumbnailUrl } from "../internal/mux";
import type { HeroVideoData, HeroVideoVariant } from "./hero-video";
import { isMuxPath, mediaTypeOf } from "./media-type";

export const bannerFill = "absolute inset-0 size-full";

const POSTER_WIDTH = 1440;

/** `key` compares themes: these objects are rebuilt each render, so identity cannot. */
interface HeroStill {
  image?: SanityImageData;
  key: string;
  url?: string;
}

function stillOf(variant?: HeroVideoVariant | null): HeroStill | null {
  if (variant?.poster?.id) {
    return { image: variant.poster, key: variant.poster.id };
  }

  // Only the Mux path may borrow Mux's generated still. A hero served from the
  // Sanity CDN must not reach image.mux.com for its poster, or the two
  // delivery paths stop being measurable against each other.
  if (!isMuxPath(mediaTypeOf(variant))) {
    return null;
  }

  const url = muxThumbnailUrl(
    muxPlaybackId(variant?.mux),
    variant?.mux?.thumbTime,
    POSTER_WIDTH,
  );

  return url ? { key: url, url } : null;
}

function HeroPoster({
  className,
  eager = false,
  still,
}: Readonly<{
  className?: string;
  eager?: boolean;
  still: HeroStill;
}>) {
  const shared = cn(
    bannerFill,
    "rounded-none! object-cover object-[50%_45%]",
    className,
  );

  if (still.url) {
    return (
      // oxlint-disable-next-line nextjs/no-img-element -- Mux serves this already sized and encoded from its own CDN; next/image would add a proxy hop for nothing.
      <img
        alt=""
        className={shared}
        fetchPriority={eager ? "high" : undefined}
        loading={eager ? "eager" : "lazy"}
        src={still.url}
      />
    );
  }

  const { image } = still;

  if (!image) {
    return null;
  }

  const dimensions = getImageDimensions(image);

  return (
    <SanityImage
      alt=""
      className={shared}
      fetchPriority={eager ? "high" : undefined}
      height={
        dimensions
          ? Math.round(POSTER_WIDTH / dimensions.aspectRatio)
          : undefined
      }
      image={image}
      loading={eager ? "eager" : "lazy"}
      width={POSTER_WIDTH}
    />
  );
}

function withoutPreview(still: HeroStill): HeroStill {
  return still.image
    ? { ...still, image: { ...still.image, preview: null } }
    : still;
}

/**
 * The still under the clip, and the whole background when there is no video.
 * Split light/dark in CSS: this renders on the server, which has no theme.
 */
export function HeroPosters({
  eager,
  video,
}: Readonly<{
  eager: boolean;
  video?: HeroVideoData | null;
}>): JSX.Element | null {
  const light = stillOf(video?.light) ?? stillOf(video?.dark);

  if (!light) {
    return null;
  }

  const dark = stillOf(video?.dark) ?? light;
  const split = dark.key !== light.key;

  return (
    <>
      <HeroPoster
        className={split ? "dark:hidden" : undefined}
        eager={eager}
        still={light}
      />
      {/* Never eager: the server cannot know the theme, so preloading both
          halves of a CSS-split pair always wastes one full-size download and
          earns a "preloaded but not used" warning. The light one carries the
          priority; the dark one arrives a beat later in dark mode. In dark
          mode it is the LCP, so the leading hero drops its LQIP preview,
          which would hide it until hydration as it did the light one. */}
      {split && (
        <HeroPoster
          className="hidden dark:block"
          still={eager ? withoutPreview(dark) : dark}
        />
      )}
    </>
  );
}
