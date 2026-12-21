import {
  getDynamicFetchOptions,
  sanityFetchMetadata,
} from "@workspace/sanity/live";
import type { DynamicFetchOptions } from "@workspace/sanity/live";
import { queryGlobalSeoSettings } from "@workspace/sanity/query";
import type { Metadata } from "next";

import { openGraphMetadata, twitterMetadata } from "@/lib/seo-social";
import type { PageType, SocialCard } from "@/lib/seo-social";
import type { Maybe } from "@/types";
import { capitalize, getBaseUrl } from "@/utils";

interface SiteConfig {
  title: string;
  description: string;
  twitterHandle: string;
  keywords: string[];
  favicon?: { svg?: string | null; ico?: string | null } | null;
  ogImage?: string | null;
}

type PageSeoData = Metadata & {
  title?: string;
  description?: string;
  ogTitle?: Maybe<string>;
  ogDescription?: Maybe<string>;
  ogImage?: Maybe<string>;
  slug?: string;
  keywords?: string[];
  seoNoIndex?: boolean;
  pageType?: PageType;
};

const NOT_FOUND_TITLE = "Page not found";

export const FALLBACK_SITE_CONFIG: SiteConfig = {
  title: "Turbo Start Sanity",
  description: "Turbo Start Sanity",
  twitterHandle: "@studioroboto",
  keywords: ["roboto", "studio", "demo", "sanity", "next", "react", "template"],
};

/** The request's own perspective: drafts in a draft-mode preview. */
async function requestPerspective(): Promise<
  DynamicFetchOptions["perspective"]
> {
  const { perspective } = await getDynamicFetchOptions();

  return perspective;
}

async function resolveSiteConfig(
  perspective?: DynamicFetchOptions["perspective"],
): Promise<SiteConfig> {
  const { data: settings } = await sanityFetchMetadata({
    query: queryGlobalSeoSettings,
    perspective: perspective ?? (await requestPerspective()),
  });

  const twitter = settings?.socialLinks?.twitter?.split("/").findLast(Boolean);

  return {
    title: settings?.siteTitle || FALLBACK_SITE_CONFIG.title,
    description: settings?.siteDescription || FALLBACK_SITE_CONFIG.description,
    twitterHandle: twitter ? `@${twitter}` : FALLBACK_SITE_CONFIG.twitterHandle,
    keywords: FALLBACK_SITE_CONFIG.keywords,
    favicon: settings?.favicon ?? null,
    ogImage: settings?.ogImage ?? null,
  };
}

function withSiteTitle(pageTitle: string, siteTitle: string): string {
  return pageTitle.includes(siteTitle)
    ? pageTitle
    : `${pageTitle} / ${siteTitle}`;
}

export async function getNotFoundMetadata(): Promise<Metadata> {
  const { title: siteTitle, description } =
    await resolveSiteConfig("published");

  return { title: withSiteTitle(NOT_FOUND_TITLE, siteTitle), description };
}

function buildPageUrl({
  baseUrl,
  slug,
}: {
  baseUrl: string;
  slug: string;
}): string {
  const normalizedSlug = slug.startsWith("/") ? slug : `/${slug}`;

  return `${baseUrl}${normalizedSlug}`;
}

function extractTitle({
  pageTitle,
  slug,
  siteTitle,
}: {
  pageTitle?: Maybe<string>;
  slug: string;
  siteTitle: string;
}): string {
  if (pageTitle) {
    return pageTitle;
  }

  if (slug && slug !== "/") {
    return capitalize(slug.replace(/^\//u, ""));
  }

  return siteTitle;
}

interface SeoSourceDocument {
  title?: string | null;
  seoTitle?: string | null;
  description?: string | null;
  seoDescription?: string | null;
  ogTitle?: string | null;
  ogDescription?: string | null;
  ogImage?: string | null;
  seoNoIndex?: boolean | null;
  _id?: string | null;
  _type?: string | null;
}

type MaybeDocument = SeoSourceDocument | null | undefined;

/**
 * `seo*` are overrides, so they win; `title` is required, so it can never be
 * the field that falls back. Pass the document's fetch still pending and the
 * site settings load beside it, not after it.
 */
export async function seoFromDocument(
  document: MaybeDocument | Promise<MaybeDocument>,
  { slug, pageType }: { slug: string; pageType?: PageSeoData["pageType"] },
): Promise<Metadata> {
  const [doc, siteConfig] = await Promise.all([document, resolveSiteConfig()]);

  if (!doc) {
    return getSEOMetadata(siteConfig, {
      title: NOT_FOUND_TITLE,
      seoNoIndex: true,
      slug,
      pageType,
    });
  }

  return getSEOMetadata(siteConfig, {
    title: doc.seoTitle || doc.title || undefined,
    description: doc.seoDescription || doc.description || undefined,
    ogTitle: doc.ogTitle,
    ogDescription: doc.ogDescription,
    ogImage: doc.ogImage,
    seoNoIndex: doc.seoNoIndex ?? false,
    slug,
    pageType,
  });
}

// SVG first so browsers that support it take it. Each slot falls back
// separately: an SVG-only setting must still emit the ICO for Safari.
function faviconIcons(favicon: SiteConfig["favicon"], baseUrl: string) {
  return [
    {
      url: favicon?.svg || `${baseUrl}/favicon.svg`,
      type: "image/svg+xml",
    },
    {
      url: favicon?.ico || `${baseUrl}/favicon.ico`,
      sizes: "16x16 32x32 48x48",
    },
  ];
}

/** The page's own fields, defaults applied; the rest of `PageSeoData` overrides. */
interface SeoFields {
  title?: string;
  description?: string;
  ogTitle?: Maybe<string>;
  ogDescription?: Maybe<string>;
  ogImage?: Maybe<string>;
  slug: string;
  keywords: string[];
  seoNoIndex: boolean;
  pageType: PageType;
}

function defaultSeoMetadata(
  siteConfig: SiteConfig,
  fields: SeoFields,
): Metadata {
  const { slug, seoNoIndex } = fields;
  const baseUrl = getBaseUrl();
  const pageUrl = buildPageUrl({ baseUrl, slug });

  const defaultTitle = extractTitle({
    pageTitle: fields.title,
    slug,
    siteTitle: siteConfig.title,
  });

  const defaultDescription = fields.description || siteConfig.description;

  const card: SocialCard = {
    title: fields.ogTitle || defaultTitle,
    description: fields.ogDescription || defaultDescription,
    // Per-page image wins, else the Settings default; neither = no OG image.
    image: fields.ogImage ?? siteConfig.ogImage,
  };

  // "Page / Site" tab titles, unless the title already carries the site name —
  // the homepage, and any `seoTitle` override written as a complete meta title
  // ("Careers — Acme"), which must not come out as "Careers — Acme / Acme".
  const fullTitle = withSiteTitle(defaultTitle, siteConfig.title);

  const markdownUrl =
    slug && slug !== "/" ? `${pageUrl}.md` : `${baseUrl}/index.md`;

  return {
    title: fullTitle,
    description: defaultDescription,
    metadataBase: new URL(baseUrl),
    creator: siteConfig.title,
    authors: [{ name: siteConfig.title }],
    // The fallback pair lives in `public/`, not `app/`: a `favicon.ico` under
    // `app/` is a Next file convention and gets its own <link> injected next to
    // this one, which can outrank the Sanity icon.
    icons: { icon: faviconIcons(siteConfig.favicon, baseUrl) },
    keywords: [...siteConfig.keywords, ...fields.keywords],
    robots: seoNoIndex ? "noindex, nofollow" : "index, follow",
    twitter: twitterMetadata(card, siteConfig.twitterHandle),
    alternates: {
      canonical: pageUrl,
      types: seoNoIndex
        ? undefined
        : { "text/markdown": [{ url: markdownUrl, title: fullTitle }] },
    },
    openGraph: openGraphMetadata(
      card,
      fields.pageType,
      siteConfig.title,
      pageUrl,
    ),
  };
}

function getSEOMetadata(
  siteConfig: SiteConfig,
  page: PageSeoData = {},
): Metadata {
  const {
    title,
    description,
    ogTitle,
    ogDescription,
    ogImage,
    slug = "/",
    keywords = [],
    seoNoIndex = false,
    pageType = "website",
    ...pageOverrides
  } = page;

  const defaultMetadata = defaultSeoMetadata(siteConfig, {
    title,
    description,
    ogTitle,
    ogDescription,
    ogImage,
    slug,
    keywords,
    seoNoIndex,
    pageType,
  });

  const { alternates: alternatesOverride, ...restOverrides } = pageOverrides;

  return {
    ...defaultMetadata,
    ...restOverrides,
    alternates: { ...defaultMetadata.alternates, ...alternatesOverride },
  };
}
