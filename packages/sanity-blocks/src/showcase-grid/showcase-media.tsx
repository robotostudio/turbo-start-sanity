import { SanityImage } from "@workspace/sanity-blocks/internal/sanity-image";
import type { SanityImageData } from "@workspace/sanity-blocks/internal/sanity-image";
import { cn } from "@workspace/tailwind-config/utils";
import type { JSX } from "react";

import { normalizedLogoHeight } from "../internal/logo-height";

export type ImageSource =
  | { kind: "sanity"; image: SanityImageData }
  | { kind: "none" };

export interface CardView {
  id: string;
  name: string;
  url: string | null;
  category: string | null;
  screenshot: ImageSource;
  logo: SanityImageData | null;
}

// Inside a link, a logo's alt would only repeat the name the link already
// reads out, so linked cards pass `decorative` and their images go silent.
export function AttributionLogo({
  item,
  base = 20,
  className,
  decorative,
}: Readonly<{
  item: CardView;
  base?: number;
  className?: string;
  decorative: boolean;
}>): JSX.Element | null {
  if (!item.logo) {
    return null;
  }

  return (
    <SanityImage
      alt={decorative ? "" : `${item.name} logo`}
      className={cn("w-auto shrink-0 object-contain", className)}
      height={24}
      image={item.logo}
      style={{
        height: normalizedLogoHeight(item.logo, {
          base,
          min: Math.round(base * 0.8),
          max: Math.round(base * 1.2),
        }),
      }}
      width={96}
    />
  );
}

export function AttributionMark({
  item,
  decorative,
}: Readonly<{ item: CardView; decorative: boolean }>): JSX.Element {
  return (
    <span className="flex size-6 shrink-0 items-center justify-center overflow-hidden bg-zinc-900 text-white">
      {item.logo ? (
        <SanityImage
          alt={decorative ? "" : `${item.name} logo`}
          className="size-full object-contain"
          height={24}
          image={item.logo}
          width={24}
        />
      ) : (
        <span className="text-sm leading-none font-medium">
          {item.name.charAt(0).toUpperCase()}
        </span>
      )}
    </span>
  );
}

export function ScreenshotImage({
  screenshot,
  name,
  sizes,
  className,
  loading,
  decorative,
}: Readonly<{
  screenshot: ImageSource;
  name: string;
  sizes: string;
  className?: string;
  loading?: "eager" | "lazy";
  decorative: boolean;
}>): JSX.Element | null {
  if (screenshot.kind === "sanity") {
    return (
      <SanityImage
        alt={decorative ? "" : `${name} website screenshot`}
        className={cn("absolute inset-0 size-full object-cover", className)}
        height={810}
        image={screenshot.image}
        loading={loading}
        sizes={sizes}
        width={1440}
      />
    );
  }

  return null;
}
