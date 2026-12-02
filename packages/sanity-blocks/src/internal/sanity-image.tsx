"use client";
import { cn } from "@workspace/tailwind-config/utils";
import type { ElementType } from "react";
import {
  SanityImage as BaseSanityImage,
  buildSrc,
  buildSrcSet,
  type WrapperProps,
} from "sanity-image";

import {
  resolveAssetId,
  SANITY_BASE_URL,
  type SanityImageData,
  svgUrlFromAssetId,
} from "./sanity-image-asset";

export type { SanityImageData } from "./sanity-image-asset";

export type SanityImageProps = {
  image: SanityImageData;
} & Omit<WrapperProps<"img">, "id">;

const ImageWrapper = <T extends ElementType = "img">(
  props: WrapperProps<T>
) => <BaseSanityImage baseUrl={SANITY_BASE_URL} {...props} />;

const HOTSPOT_KEYS = ["x", "y"] as const;
const CROP_KEYS = ["top", "bottom", "left", "right"] as const;

// A half-filled hotspot/crop reaches `sanity-image` as NaN and yields a broken
// transform, so anything not fully numeric is dropped.
function isFiniteAll(
  value: unknown,
  keys: readonly string[]
): value is Record<string, number> {
  if (!value || typeof value !== "object") {
    return false;
  }
  const record = value as Record<string, unknown>;
  return keys.every((key) => Number.isFinite(record[key]));
}

export function SanityImage({ image, ...props }: SanityImageProps) {
  const id = resolveAssetId(image);
  if (!(id && image)) {
    return null;
  }

  // SVG fast-path: render the untransformed vector directly so it stays crisp
  // at any display size. No `data-lqip`, so the global
  // `img[data-lqip]{image-rendering:pixelated}` rule can't touch it, and
  // `object-contain` keeps the logo from being cropped by the global
  // `img{object-fit:cover}`.
  const svgUrl = svgUrlFromAssetId(id);
  if (svgUrl) {
    return (
      // biome-ignore lint/performance/noImgElement: intentional plain <img> to serve the original SVG untouched by the CDN transform pipeline.
      <img
        alt={props.alt ?? image.alt ?? ""}
        className={cn("object-contain", props.className)}
        decoding="async"
        height={props.height}
        loading={props.loading ?? "lazy"}
        src={svgUrl}
        style={props.style}
        width={props.width}
      />
    );
  }

  const processedData = {
    id,
    alt: props.alt ?? image.alt ?? "",
    ...(image.preview && { preview: image.preview }),
    ...(isFiniteAll(image.hotspot, HOTSPOT_KEYS) && { hotspot: image.hotspot }),
    ...(isFiniteAll(image.crop, CROP_KEYS) && { crop: image.crop }),
  };

  // The sanity-image lib hides the real <img> (opacity:0) until an onLoad
  // handler reveals it, so a preview image never appears without JS.
  // NoScriptFallback renders a plain, correctly-sized <img> for that case; the
  // global `img[data-lqip]{display:none}` no-JS rule hides the lib placeholder.
  return (
    <>
      <ImageWrapper {...props} {...processedData} />
      {image.preview ? (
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
    width: typeof imgProps.width === "number" ? imgProps.width : undefined,
    height: typeof imgProps.height === "number" ? imgProps.height : undefined,
    mode: imgProps.mode,
    ...(hotspot && { hotspot }),
    ...(crop && { crop }),
  };
  return (
    <noscript>
      {/* biome-ignore lint/performance/noImgElement: no-JS fallback; next/image needs JS. */}
      <img
        alt={alt}
        className={imgProps.className}
        height={imgProps.height}
        loading={imgProps.loading}
        sizes={imgProps.sizes}
        src={buildSrc(query).src}
        srcSet={buildSrcSet(query).join(", ")}
        style={imgProps.style}
        width={imgProps.width}
      />
    </noscript>
  );
}
