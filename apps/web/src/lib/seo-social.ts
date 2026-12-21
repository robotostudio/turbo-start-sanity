import type { Metadata } from "next";

import type { Maybe } from "@/types";

export type PageType = Extract<Metadata["openGraph"], { type: string }>["type"];

/** The page's social card: its text and image. */
export interface SocialCard {
  title: string;
  description: string;
  image: Maybe<string>;
}

export function twitterMetadata(
  card: SocialCard,
  twitterHandle: string | undefined,
): Metadata["twitter"] {
  return {
    card: "summary_large_image",
    images: card.image ? [card.image] : undefined,
    ...(twitterHandle && { creator: twitterHandle }),
    title: card.title,
    description: card.description,
  };
}

export function openGraphMetadata(
  card: SocialCard,
  pageType: PageType,
  siteName: string,
  url: string,
): Metadata["openGraph"] {
  const ogImages = card.image
    ? [
        {
          url: card.image,
          width: 1200,
          height: 630,
          alt: card.title,
          secureUrl: card.image,
        },
      ]
    : undefined;

  return {
    type: pageType,
    // Fixed: Settings has no language field, and every page is `lang="en"`.
    locale: "en_GB",
    description: card.description,
    title: card.title,
    siteName,
    images: ogImages,
    url,
  };
}
