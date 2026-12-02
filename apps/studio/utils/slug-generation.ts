import slugify from "slugify";

import { getDocumentTypeConfig } from "@/utils/slug-validation";

function cleanSlug(slug: string): string {
  if (!slug) {
    return "";
  }

  return slugify(slug, { lower: true, strict: true });
}

/** Generate a slug from a document title using doc type conventions. */
export function generateSlugFromTitle(
  title: string,
  documentType: string,
  currentSlug?: string,
): string {
  if (!title.trim()) {
    return "";
  }

  const clean = cleanSlug(title);

  if (!clean) {
    return "";
  }

  switch (documentType) {
    case "homePage": {
      return "/";
    }

    case "blogIndex": {
      return "/blog";
    }

    case "author": {
      return `/author/${clean}`;
    }

    case "blog": {
      return `/blog/${clean}`;
    }

    case "page": {
      if (currentSlug?.includes("/") === true) {
        const segments = currentSlug.split("/").filter(Boolean);

        if (segments.length > 1) {
          return `/${segments.slice(0, -1).join("/")}/${clean}`;
        }
      }

      return `/${clean}`;
    }

    default: {
      const config = getDocumentTypeConfig(documentType);

      if (config.requiredPrefix) {
        return config.requiredPrefix.endsWith("/")
          ? `${config.requiredPrefix}${clean}`
          : `${config.requiredPrefix}/${clean}`;
      }

      return `/${clean}`;
    }
  }
}
