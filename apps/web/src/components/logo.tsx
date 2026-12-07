import { SanityImage } from "@workspace/sanity-blocks/internal/sanity-image";
import type { SanityImageData } from "@workspace/sanity-blocks/internal/sanity-image";
import { cn } from "@workspace/tailwind-config/utils";
import Link from "next/link";
import type { JSX } from "react";

interface LogoProps {
  image?: SanityImageData | null;
  imageDark?: SanityImageData | null;
  alt?: string | null;
  className?: string;
  linkClassName?: string;
  /** Loads eagerly. Only the logo above the fold (the navbar) sets it. */
  priority?: boolean;
}

/** One logo image, its alt replaced when the caller passes one. */
function LogoImage({
  image,
  alt,
  className,
  loading,
}: Readonly<{
  image: SanityImageData;
  alt: string | null;
  className: string;
  loading: "eager" | "lazy";
}>) {
  return (
    <SanityImage
      className={className}
      height={32}
      image={{ ...image, alt: alt ?? image.alt, preview: null }}
      loading={loading}
      sizes="210px"
      width={210}
    />
  );
}

/** The site name as a home link, for a site with no logo image. */
function TextLogo({
  alt,
  linkClassName,
}: Readonly<Pick<LogoProps, "alt" | "linkClassName">>) {
  return (
    <Link
      className={cn(
        "focus-ring inline-block rounded-none text-lg font-semibold",
        linkClassName,
      )}
      href="/"
    >
      {alt || "Home"}
    </Link>
  );
}

export function Logo({
  image,
  imageDark,
  alt = "logo",
  className,
  linkClassName,
  priority = false,
}: LogoProps): JSX.Element {
  if (!image?.id) {
    return <TextLogo alt={alt} linkClassName={linkClassName} />;
  }

  // A logo is small and keeps no blurred placeholder: with one, a lazy logo
  // fades in from the LQIP, and the drawer logo does so on every open.
  const loading = priority ? "eager" : "lazy";

  return (
    <Link
      className={cn("focus-ring inline-block rounded-none", linkClassName)}
      href="/"
    >
      {imageDark?.id ? (
        <>
          <LogoImage
            alt={alt}
            className={cn("h-auto w-44 dark:hidden", className)}
            image={image}
            loading={loading}
          />
          <LogoImage
            alt={alt}
            className={cn("hidden h-auto w-44 dark:block", className)}
            image={imageDark}
            loading={loading}
          />
        </>
      ) : (
        <LogoImage
          alt={alt}
          className={cn("h-auto w-44", className)}
          image={image}
          loading={loading}
        />
      )}
    </Link>
  );
}
