"use client";

import { cn } from "@workspace/tailwind-config/utils";
import type { ElementType, JSX } from "react";
import { SanityImage as BaseSanityImage, buildSrc } from "sanity-image";
import type { WrapperProps } from "sanity-image";

import {
  resolveAssetId,
  SANITY_BASE_URL,
  svgUrlFromAssetId,
} from "./sanity-image-asset";
import type { SanityImageData } from "./sanity-image-asset";

export type { SanityImageData } from "./sanity-image-asset";

export type SanityImageProps = {
  image: SanityImageData;
} & Omit<WrapperProps<"img">, "id">;

function ImageWrapper<T extends ElementType = "img">(props: WrapperProps<T>) {
  return <BaseSanityImage baseUrl={SANITY_BASE_URL} {...props} />;
}

const HOTSPOT_KEYS = ["x", "y"] as const;

const CROP_KEYS = ["top", "bottom", "left", "right"] as const;

// A half-filled hotspot/crop reaches `sanity-image` as NaN and yields a broken
// transform, so anything not fully numeric is dropped.
function isFiniteAll<K extends string>(
  value: Partial<Record<K, number | null>> | null | undefined,
  keys: readonly K[],
): value is Record<K, number> {
  if (!value) {
    return false;
  }

  return keys.every((key) => Number.isFinite(value[key]));
}

export function SanityImage({
  image,
  ...props
}: SanityImageProps): JSX.Element | null {
  const id = resolveAssetId(image);

  if (!id) {
    return null;
  }

  // SVG fast-path: render the untransformed vector directly so it stays crisp
  // at any display size. No `data-lqip`, so the global
  // `img[data-lqip]{image-rendering:pixelated}` rule can't touch it, and
  // `object-contain` keeps the logo from being cropped by the global
  // `img{object-fit:cover}`.
  const svgUrl = svgUrlFromAssetId(id);
  // oxlint-disable-next-line roboto/no-nullish-string-default -- alt="" from the caller marks the image decorative; `||` would replace it with the asset's alt.
  const alt = props.alt ?? image.alt ?? "";

  if (svgUrl) {
    return (
      // oxlint-disable-next-line nextjs/no-img-element -- a plain <img> serves the original SVG untouched by the CDN transform pipeline.
      <img
        alt={alt}
        className={cn("object-contain", props.className)}
        decoding="async"
        height={props.height}
        loading={props.loading || "lazy"}
        src={svgUrl}
        style={props.style}
        width={props.width}
      />
    );
  }

  // The lib's preview mode hides the real <img> (opacity:0) until a React
  // onLoad reveals it, so the image cannot paint before hydration. That is
  // fine below the fold, and the LCP's whole cost above it: a priority image
  // drops the preview and renders one plain <img src srcSet> on the server.
  const isPriority =
    props.loading === "eager" || props.fetchPriority === "high";

  const preview = isPriority ? undefined : image.preview;

  const processedData = {
    id,
    alt,
    ...(preview && { preview }),
    ...(isFiniteAll(image.hotspot, HOTSPOT_KEYS) && { hotspot: image.hotspot }),
    ...(isFiniteAll(image.crop, CROP_KEYS) && { crop: image.crop }),
  };

  // A preview image never appears without JS. NoScriptFallback renders a
  // plain, correctly-sized <img> for that case; the global
  // `img[data-lqip]{display:none}` no-JS rule hides the lib placeholder.
  return (
    <>
      <ImageWrapper {...props} {...processedData} />
      {preview ? (
        <NoScriptFallback
          alt={processedData.alt}
          crop={processedData.crop}
          hotspot={processedData.hotspot}
          id={id}
          imgProps={props}
        />
      ) : null}
    </>
  );
}

// Plain <img> shown only with JS off, reusing the caller's layout props and the
// same URL builder the lib uses, so crop/hotspot framing matches the JS render.
// One `src` at the requested width, no srcset: the noscript text ships in every
// page's HTML, and a full candidate list per image adds up on a logo grid.
function NoScriptFallback({
  alt,
  crop,
  hotspot,
  id,
  imgProps,
}: Readonly<{
  alt: string;
  crop?: SanityImageData["crop"];
  hotspot?: SanityImageData["hotspot"];
  id: string;
  imgProps: Omit<WrapperProps<"img">, "id">;
}>) {
  const query = {
    baseUrl: SANITY_BASE_URL,
    id,
    width: imgProps.width,
    height: imgProps.height,
    mode: imgProps.mode,
    ...(hotspot && { hotspot }),
    ...(crop && { crop }),
  };

  return (
    <noscript>
      {/* oxlint-disable-next-line nextjs/no-img-element -- no-JS fallback; next/image needs JS. */}
      <img
        alt={alt}
        className={imgProps.className}
        height={imgProps.height}
        loading={imgProps.loading}
        src={buildSrc(query).src}
        style={imgProps.style}
        width={imgProps.width}
      />
    </noscript>
  );
}
