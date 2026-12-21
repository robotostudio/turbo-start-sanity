import { Logger } from "@workspace/logger";
import {
  absolutizeUrl,
  escapeMarkdown,
  formatUrl,
} from "@workspace/sanity-blocks/internal/portable-text-to-markdown";
import { sanityFetch } from "@workspace/sanity/live";
import {
  queryGlobalSeoSettings,
  querySitemapData,
} from "@workspace/sanity/query";
import type { QuerySitemapDataResult } from "@workspace/sanity/types";

import { getBaseUrl, getSiteHost } from "@/utils";

const logger = new Logger("LlmsTxt");

const BASE_URL = getBaseUrl();

/** A Markdown list link to a page's `.md` version. Titles and slugs are editor
 * content, so both go through the same escaping as every other `.md` link. */
function mdLinkLine(title: string, slug: string): string {
  const path = slug.startsWith("/") ? slug : `/${slug}`;
  const href = formatUrl(absolutizeUrl(`${path}.md`, BASE_URL));

  return `- [${escapeMarkdown(title)}](${href})`;
}

const PUBLISHED = { perspective: "published", stega: false } as const;

const HEADERS = {
  "content-type": "text/plain; charset=utf-8",
  "cache-control": "public, s-maxage=3600, stale-while-revalidate=86400",
  // For agents, not search results; every entry it lists is indexable already.
  "x-robots-tag": "noindex",
} as const;

async function fetchSettings() {
  "use cache";

  const { data } = await sanityFetch({
    query: queryGlobalSeoSettings,
    ...PUBLISHED,
  });

  return data;
}

// Shares the sitemap's query — same `seoNoIndex != true` filter. Not
// `querySlugPagePaths` / `queryAllBlogDataForSearch`: those feed
// `generateStaticParams` and on-site search, which must still see noindexed docs.
async function fetchIndex() {
  "use cache";

  const { data } = await sanityFetch({
    query: querySitemapData,
    ...PUBLISHED,
  });

  return data;
}

function slugToTitle(slug: string): string {
  return slug
    .replace(/^\//u, "")
    .split("/")
    .filter(Boolean)
    .map((segment) =>
      segment
        .split("-")
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" "),
    )
    .join(" / ");
}

/** Editor text on one line (a newline would end the heading or quote),
 * escaped like every other title in the .md output. */
function oneLine(text: string): string {
  return escapeMarkdown(text.replaceAll(/\s+/gu, " "));
}

function pageLines({
  homePage,
  blogIndex,
  slugPages,
}: QuerySitemapDataResult): string[] {
  return [
    // Singletons, not `page`s, so absent from the slug list: kept out when
    // noindex, as the sitemap keeps them out.
    ...(homePage?.seoNoIndex ? [] : [mdLinkLine("Home", "/index")]),
    ...(blogIndex?.seoNoIndex ? [] : [mdLinkLine("Blog", "/blog")]),
    ...slugPages.flatMap(({ slug }) => {
      if (!slug) {
        return [];
      }

      return [mdLinkLine(slugToTitle(slug), slug)];
    }),
  ];
}

function blogLines(posts: QuerySitemapDataResult["blogPages"]): string[] {
  return posts.flatMap((post) =>
    post.slug
      ? [mdLinkLine(post.title || slugToTitle(post.slug), post.slug)]
      : [],
  );
}

export async function GET(): Promise<Response> {
  const [settingsResult, indexResult] = await Promise.allSettled([
    fetchSettings(),
    fetchIndex(),
  ]);

  if (settingsResult.status === "rejected") {
    logger.error("llms.txt: settings fetch failed", settingsResult.reason);
  }

  // Settings only decorate the header, but the index IS the document: a 200
  // with an empty one tells crawlers the site has no pages, for an hour.
  if (indexResult.status === "rejected") {
    logger.error("llms.txt: content fetch failed", indexResult.reason);

    return new Response("llms.txt is temporarily unavailable\n", {
      status: 503,
      headers: {
        "content-type": "text/plain; charset=utf-8",
        "cache-control": "no-store",
        "x-robots-tag": "noindex",
      },
    });
  }

  const settings =
    settingsResult.status === "fulfilled" ? settingsResult.value : null;

  const index = indexResult.value;

  const siteTitle = oneLine(settings?.siteTitle || getSiteHost());
  const siteDescription = oneLine(settings?.siteDescription || "");

  const body = [
    `# ${siteTitle}`,
    ...(siteDescription ? [`> ${siteDescription}`] : []),
    "",
    "## Pages",
    ...pageLines(index),
    "",
    "## Blog",
    ...blogLines(index.blogPages),
  ].join("\n");

  return new Response(`${body}\n`, { headers: HEADERS });
}
