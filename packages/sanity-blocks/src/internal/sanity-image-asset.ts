import { env } from "@workspace/env/client";

// Pure helpers for Sanity image asset ids. They live apart from the
// `"use client"` SanityImage module so a Server Component can call them:
// a function exported from a client module is only a client reference on the
// server, and calling one throws at render.

export const SANITY_BASE_URL =
  `https://cdn.sanity.io/images/${env.NEXT_PUBLIC_SANITY_PROJECT_ID}/${env.NEXT_PUBLIC_SANITY_DATASET}/` as const;

export interface SanityImageData {
  id?: string | null;
  alt?: string | null;
  preview?: string | null;
  hotspot?: { x: number; y: number } | null;
  crop?: {
    bottom: number;
    left: number;
    right: number;
    top: number;
  } | null;
}

// A well-formed Sanity image asset id: `image-<assetId>-<width>x<height>-<format>`.
const SANITY_ASSET_ID = /^image-[a-zA-Z0-9]+-\d+x\d+-\w+$/u;

// Build the URL for the ORIGINAL SVG asset on the CDN, or null when the id
// isn't an SVG. The `sanity-image` lib emits width-based `?w=…` srcsets, which
// makes the CDN rasterize an SVG into a low-res bitmap that then upscales
// (visible pixelation). For SVG sources we skip that pipeline and point a plain
// <img> at the untransformed file: `image-<hash>-<w>x<h>-svg` →
// `${SANITY_BASE_URL}<hash>-<w>x<h>.svg` (drop the `image-` prefix, swap the
// trailing `-svg` for `.svg`).
export function svgUrlFromAssetId(id: string | null): string | null {
  if (id?.endsWith("-svg") !== true) {
    return null;
  }

  const filename = `${id.replace(/^image-/u, "").replace(/-svg$/u, "")}.svg`;

  return `${SANITY_BASE_URL}${filename}`;
}

// Normalize a Sanity image ref to its canonical asset id, or null when it's
// missing/malformed. Selecting an asset via the media library can prepend a
// stray `drafts.` prefix (assets have no draft/published split); strip it and
// reject anything that still isn't a full `image-…` ref so a malformed value
// degrades to nothing instead of throwing "Could not parse image ID". Exported
// so callers gate on the exact same validity as SanityImage.
export function resolveAssetId(
  image: SanityImageData | null | undefined,
): string | null {
  // oxlint-disable-next-line roboto/no-runtime-typeof -- the I/O boundary: GROQ data is unparsed, and a malformed reference can carry a non-string id.
  if (!image?.id || typeof image.id !== "string") {
    return null;
  }

  const id = image.id.replace(/^drafts\./u, "");

  return SANITY_ASSET_ID.test(id) ? id : null;
}

// Extract the pixel dimensions Sanity encodes in an asset id
// (`image-<hash>-<width>x<height>-<format>`). Returns null when the id is
// missing/malformed. Used to normalize logo sizing by aspect ratio so a wide
// wordmark and a square icon read as the same visual weight (the "logo soup"
// problem) without any extra CMS fields.
export function getImageDimensions(
  image: SanityImageData | null | undefined,
): { width: number; height: number; aspectRatio: number } | null {
  const id = resolveAssetId(image);

  if (!id) {
    return null;
  }

  const match = /-(\d+)x(\d+)-/u.exec(id);

  if (!match) {
    return null;
  }

  const width = Number(match[1]);
  const height = Number(match[2]);

  if (!(width > 0 && height > 0)) {
    return null;
  }

  return { width, height, aspectRatio: width / height };
}
