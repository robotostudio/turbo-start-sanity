import { isPortableTextTextBlock } from "sanity";
import type { PortableTextBlock, StringOptions } from "sanity";

const isRelativeUrl = (url: string) =>
  url.startsWith("/") || url.startsWith("#") || url.startsWith("?");

const ALLOWED_PROTOCOLS = new Set(["http:", "https:", "mailto:", "tel:"]);

export const isValidUrl = (url: string): boolean => {
  try {
    return ALLOWED_PROTOCOLS.has(new URL(url).protocol);
  } catch {
    return isRelativeUrl(url);
  }
};

export const capitalize = (str: string): string =>
  str.charAt(0).toUpperCase() + str.slice(1);

export const getTitleCase = (name: string): string => {
  const titleTemp = name.replaceAll(/([A-Z])/gu, " $1");

  return titleTemp.charAt(0).toUpperCase() + titleTemp.slice(1);
};

export const createRadioListLayout = (
  items: string[],
  options?: StringOptions,
): StringOptions => ({
  layout: "radio",
  list: items.map((item) => ({ title: getTitleCase(item), value: item })),
  ...options,
});

export const parseRichTextToString = (
  value: PortableTextBlock[] | undefined,
  maxWords: number,
): string => {
  if (!value) {
    return "No Content";
  }

  const text = value.map((val) => {
    const test = isPortableTextTextBlock(val);

    if (!test) {
      return "";
    }

    return val.children
      .map((child) => child.text)
      .filter(Boolean)
      .join(" ");
  });

  if (maxWords) {
    return `${text.join(" ").split(" ").slice(0, maxWords).join(" ")}...`;
  }

  return text.join(" ");
};

/**
 * Determines the presentation URL based on the current environment.
 * Uses localhost:3000 for development.
 * In production, requires SANITY_STUDIO_PRESENTATION_URL to be set.
 * @throws {Error} If SANITY_STUDIO_PRESENTATION_URL is not set in production
 */
export const getPresentationUrl = (): string => {
  if (process.env.NODE_ENV === "development") {
    return "http://localhost:3000";
  }

  const presentationUrl = process.env.SANITY_STUDIO_PRESENTATION_URL;

  if (!presentationUrl) {
    throw new Error(
      "SANITY_STUDIO_PRESENTATION_URL must be set in production environment",
    );
  }

  return presentationUrl;
};
