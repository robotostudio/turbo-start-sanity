import {
  SanityImage,
  type SanityImageData,
} from "@workspace/sanity-blocks/internal/sanity-image";
import { cn } from "@workspace/tailwind-config/utils";
import Link from "next/link";

type LogoProps = {
  image?: SanityImageData | null;
  imageDark?: SanityImageData | null;
  alt?: string | null;
  className?: string;
  linkClassName?: string;
  /** Loads eagerly. Only the logo above the fold (the navbar) sets it. */
  priority?: boolean;
};

export function Logo({
  image,
  imageDark,
  alt = "logo",
  className,
  linkClassName,
  priority = false,
}: LogoProps) {
  if (!image?.id) {
    return (
      <Link
        className={cn(
          "focus-ring inline-block rounded-none font-semibold text-lg",
          linkClassName
        )}
        href="/"
      >
        {alt ?? "Home"}
      </Link>
    );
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
          <SanityImage
            className={cn("h-auto w-44 dark:hidden", className)}
            height={32}
            image={{ ...image, alt: alt ?? image.alt, preview: null }}
            loading={loading}
            sizes="210px"
            width={210}
          />
          <SanityImage
            className={cn("hidden h-auto w-44 dark:block", className)}
            height={32}
            image={{ ...imageDark, alt: alt ?? imageDark.alt, preview: null }}
            loading={loading}
            sizes="210px"
            width={210}
          />
        </>
      ) : (
        <SanityImage
          className={cn("h-auto w-44", className)}
          height={32}
          image={{ ...image, alt: alt ?? image.alt, preview: null }}
          loading={loading}
          sizes="210px"
          width={210}
        />
      )}
    </Link>
  );
}
