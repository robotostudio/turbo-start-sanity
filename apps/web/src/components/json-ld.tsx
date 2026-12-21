import { urlFor } from "@workspace/sanity/client";
import type {
  QueryBlogSlugPageDataResult,
  QuerySettingsDataResult,
} from "@workspace/sanity/types";
import { stegaClean } from "next-sanity";
import type { JSX } from "react";
import type {
  Article,
  Organization,
  Person,
  Thing,
  WebSite,
  WithContext,
} from "schema-dts";

import { getJsonLdSettings } from "@/lib/json-ld-data";
import { getBaseUrl, getSiteHost } from "@/utils";

// Escape <, >, & to \uXXXX so a "</script>" in any CMS field can't break out of
// the tag. JSON-LD is parsed as data (not executed), so escaping < is what
// matters; the result stays valid JSON for crawlers.
function serializeJsonLd(data: WithContext<Thing>): string {
  return JSON.stringify(data)
    .replaceAll("<", String.raw`\u003c`)
    .replaceAll(">", String.raw`\u003e`)
    .replaceAll("&", String.raw`\u0026`);
}

export function JsonLdScript({
  data,
  id,
}: {
  data: WithContext<Thing>;
  id: string;
}): JSX.Element {
  return (
    <script
      // oxlint-disable-next-line react/no-danger -- JSON-LD must reach crawlers as raw script text; serializeJsonLd escapes <, > and & so no CMS field can close the tag
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
      id={id}
      type="application/ld+json"
    />
  );
}

const IMAGE_SIZE_WIDTH = 1920;

const IMAGE_SIZE_HEIGHT = 1080;

const IMAGE_QUALITY = 80;

function buildSafeImageUrl(image?: { id?: string | null }): string | undefined {
  return image?.id
    ? urlFor({ ...image, _id: image.id })
        .size(IMAGE_SIZE_WIDTH, IMAGE_SIZE_HEIGHT)
        .dpr(2)
        .auto("format")
        .quality(IMAGE_QUALITY)
        .url()
    : undefined;
}

interface ArticleJsonLdProps {
  article: QueryBlogSlugPageDataResult;
}

function articleAuthor(
  author: NonNullable<NonNullable<QueryBlogSlugPageDataResult>["authors"]>,
  baseUrl: string,
): Person {
  return {
    "@type": "Person",
    name: author.name,
    url: baseUrl,
    image: author.image
      ? {
          "@type": "ImageObject",
          url: buildSafeImageUrl(author.image),
        }
      : undefined,
  };
}

function articlePublisher(settings?: QuerySettingsDataResult): Organization {
  return {
    "@type": "Organization",
    name: settings?.siteTitle || getSiteHost(),
    logo: settings?.logo
      ? {
          "@type": "ImageObject",
          url: settings.logo,
        }
      : undefined,
  };
}

// Reads Settings itself (cached), so the publisher is the site's, not a
// fallback a caller forgot to fill in.
export async function ArticleJsonLd({
  article: rawArticle,
}: Readonly<ArticleJsonLdProps>): Promise<JSX.Element | null> {
  if (!rawArticle) {
    return null;
  }

  const article = stegaClean(rawArticle);
  const settings = stegaClean(await getJsonLdSettings());

  const baseUrl = getBaseUrl();
  const articleUrl = `${baseUrl}${article.slug}`;
  const imageUrl = buildSafeImageUrl(article.image);

  const articleJsonLd: WithContext<Article> = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: article.title,
    description: article.description || undefined,
    image: imageUrl ? [imageUrl] : undefined,
    author: article.authors
      ? [articleAuthor(article.authors, baseUrl)]
      : undefined,
    publisher: articlePublisher(settings),
    // Sanity sets `_createdAt` and `_updatedAt` on every document.
    datePublished: new Date(
      article.publishedAt || article._createdAt,
    ).toISOString(),
    dateModified: new Date(
      article.updatedAt || article._updatedAt,
    ).toISOString(),
    url: articleUrl,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": articleUrl,
    },
  };

  return (
    <JsonLdScript data={articleJsonLd} id={`article-json-ld-${article.slug}`} />
  );
}

interface OrganizationJsonLdProps {
  settings: QuerySettingsDataResult;
}

function OrganizationJsonLd({ settings }: Readonly<OrganizationJsonLdProps>) {
  if (!settings) {
    return null;
  }

  const baseUrl = getBaseUrl();

  const socialLinks = settings.socialLinks
    ? Object.values(settings.socialLinks).filter(Boolean)
    : undefined;

  const organizationJsonLd: WithContext<Organization> = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: settings.siteTitle,
    description: settings.siteDescription || undefined,
    url: baseUrl,
    logo: settings.logo
      ? {
          "@type": "ImageObject",
          url: settings.logo,
        }
      : undefined,
    contactPoint: settings.contactEmail
      ? {
          "@type": "ContactPoint",
          email: settings.contactEmail,
          contactType: "customer service",
        }
      : undefined,
    sameAs: socialLinks && socialLinks.length > 0 ? socialLinks : undefined,
  };

  return <JsonLdScript data={organizationJsonLd} id="organization-json-ld" />;
}

interface WebSiteJsonLdProps {
  settings: QuerySettingsDataResult;
}

function WebSiteJsonLd({ settings }: Readonly<WebSiteJsonLdProps>) {
  if (!settings) {
    return null;
  }

  const baseUrl = getBaseUrl();

  const websiteJsonLd: WithContext<WebSite> = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: settings.siteTitle,
    description: settings.siteDescription || undefined,
    url: baseUrl,
    publisher: {
      "@type": "Organization",
      name: settings.siteTitle,
    },
  };

  return <JsonLdScript data={websiteJsonLd} id="website-json-ld" />;
}

interface CombinedJsonLdProps {
  includeWebsite?: boolean;
  includeOrganization?: boolean;
}

export async function CombinedJsonLd({
  includeWebsite = false,
  includeOrganization = false,
}: CombinedJsonLdProps): Promise<JSX.Element> {
  const res = await getJsonLdSettings();

  const cleanSettings = stegaClean(res);

  return (
    <>
      {includeWebsite && cleanSettings && (
        <WebSiteJsonLd settings={cleanSettings} />
      )}
      {includeOrganization && cleanSettings && (
        <OrganizationJsonLd settings={cleanSettings} />
      )}
    </>
  );
}
