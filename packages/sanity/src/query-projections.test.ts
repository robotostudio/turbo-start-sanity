import { evaluate, parse } from "groq-js";
import { describe, expect, it } from "vitest";

import {
  queryAllBlogDataForSearch,
  queryBlogIndexPage,
  queryBlogPostLinks,
  queryBlogSlugPageData,
  queryBlogSlugPageSeo,
  queryHomePageData,
  queryHomePageSeo,
  querySlugPageData,
  querySlugPageSeo,
} from "./query";

// Every document, block and list item below carries `unread`, a field no
// renderer, Markdown serializer or JSON-LD builder reads. A query that spreads
// `...` returns it; one that lists its fields does not.
const UNREAD = { unread: "an editor or plugin added this" };

const ref = (id: string) => ({ _ref: id, _type: "reference" });

const image = { ...UNREAD, asset: ref("image-a-1x1-png"), alt: "Alt" };

const url = {
  type: "external",
  external: "https://example.com",
  openInNewTab: true,
};

const muxAsset = {
  _id: "mux-asset",
  _type: "mux.videoAsset",
  playbackId: "pb",
  status: "ready",
  thumbTime: 2,
  filename: "clip.mp4",
  data: {
    aspect_ratio: "16:9",
    playback_ids: [{ id: "pb", policy: "public" }],
  },
};

const block = (key: string, text: string) => ({
  _key: key,
  _type: "block",
  style: "normal",
  markDefs: [],
  children: [{ _key: `${key}s`, _type: "span", marks: [], text }],
});

const richText = [block("p", "Body")];

const pageBuilder = [
  {
    ...UNREAD,
    _key: "cta",
    _type: "cta",
    eyebrow: "Eyebrow",
    title: "CTA",
    richText,
    buttons: [{ ...UNREAD, _key: "b", _type: "button", text: "Go", url }],
    usedByTeams: {
      ...UNREAD,
      title: "Teams",
      logos: [{ ...UNREAD, _key: "l", _type: "usedByTeamsLogo", image, url }],
    },
  },
  {
    ...UNREAD,
    _key: "hero",
    _type: "hero",
    badge: "Badge",
    title: "Hero",
    richText,
    buttons: [{ ...UNREAD, _key: "hb", _type: "button", text: "Start", url }],
    video: {
      ...UNREAD,
      light: { ...UNREAD, mediaType: "sanity", poster: image },
      dark: {
        ...UNREAD,
        mediaType: "mux",
        mux: { ...UNREAD, asset: ref(muxAsset._id) },
        poster: image,
      },
    },
  },
  {
    ...UNREAD,
    _key: "split",
    _type: "heroSplit",
    title: "Split",
    subtitle: "Sub",
    image,
  },
  {
    ...UNREAD,
    _key: "faq",
    _type: "faqAccordion",
    eyebrow: "FAQ",
    title: "FAQ",
    subtitle: "Sub",
    link: { ...UNREAD, title: "More", description: "Read more", url },
    categories: [
      { ...UNREAD, _key: "cat", title: "General", faqs: [ref("faq")] },
    ],
  },
  {
    ...UNREAD,
    _key: "cards",
    _type: "featureCardsIcon",
    eyebrow: "Cards",
    title: "Cards",
    richText,
    cards: [
      {
        ...UNREAD,
        _key: "c",
        _type: "featureCardIcon",
        icon: "star",
        title: "Card",
        richText,
      },
    ],
  },
  { ...UNREAD, _key: "logos", _type: "logoCloud", logos: [] },
  {
    ...UNREAD,
    _key: "logos2",
    _type: "logoCloud",
    logos: [{ ...UNREAD, _key: "l", _type: "logoCloudItem", image, url }],
  },
  {
    ...UNREAD,
    _key: "social",
    _type: "socialGrid",
    eyebrow: "Social",
    title: "Social",
    subtitle: "Sub",
    socials: [
      {
        ...UNREAD,
        _key: "s",
        _type: "socialGridItem",
        platform: "github",
        label: "GitHub",
        logo: image,
        url,
      },
    ],
  },
  {
    ...UNREAD,
    _key: "show",
    _type: "showcaseGrid",
    title: "Showcase",
    description: "Sites",
    items: [
      {
        ...UNREAD,
        _key: "i",
        siteName: "Site",
        url: "https://example.com",
        category: "Agency",
        screenshot: image,
        attributionLogo: image,
        featured: true,
      },
    ],
  },
  {
    ...UNREAD,
    _key: "rt",
    _type: "richTextBlock",
    eyebrow: "RT",
    title: "RT",
    richText,
  },
  {
    ...UNREAD,
    _key: "video",
    _type: "videoFeature",
    eyebrow: "Video",
    title: "Video",
    richText,
    caption: "Caption",
    video: { ...UNREAD, autoPlay: true, loop: false },
  },
  {
    ...UNREAD,
    _key: "news",
    _type: "subscribeNewsletter",
    title: "News",
    testimonial: { ...UNREAD, authorName: "Ada", authorImage: image },
  },
];

const ogAsset = {
  _id: "image-og-1x1-png",
  _type: "sanity.imageAsset",
  url: "https://cdn.example.com/og.png",
};

const seoImage = { asset: ref(ogAsset._id) };

const ogImage = `${ogAsset.url}?w=1200&h=630&fit=crop&fm=jpg&q=80`;

const seo = {
  seoTitle: "SEO title",
  seoDescription: "SEO description",
  ogTitle: "OG title",
  ogDescription: "OG description",
  seoNoIndex: true,
};

const author = {
  ...UNREAD,
  _id: "author",
  _type: "author",
  name: "Ada",
  position: "Engineer",
  image,
};

const post = {
  ...UNREAD,
  ...seo,
  seoImage,
  _id: "post",
  _type: "blog",
  _createdAt: "2026-01-01T00:00:00Z",
  _updatedAt: "2026-01-02T00:00:00Z",
  title: "Post",
  description: "A post",
  slug: { current: "/blog/post" },
  publishedAt: "2026-01-01",
  updatedAt: "2026-01-03",
  category: "sanity",
  authors: [{ _key: "a", ...ref("author") }],
  image,
  richText,
};

const faq = {
  ...UNREAD,
  _id: "faq",
  _type: "faq",
  title: "What is it?",
  richText,
};

const dataset = [
  author,
  faq,
  muxAsset,
  ogAsset,
  post,
  {
    ...UNREAD,
    ...seo,
    seoImage,
    _id: "homePage",
    _type: "homePage",
    title: "Home",
    description: "Home page",
    slug: { current: "/" },
    pageBuilder,
  },
  {
    ...UNREAD,
    ...seo,
    seoImage,
    _id: "page",
    _type: "page",
    title: "About",
    description: "About page",
    slug: { current: "/about" },
    pageBuilder,
  },
  {
    ...UNREAD,
    ...seo,
    seoImage,
    _id: "blogIndex",
    _type: "blogIndex",
    title: "Blog",
    description: "All posts",
    slug: { current: "/blog" },
    pageBuilder,
  },
];

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

async function run(query: string, slug = ""): Promise<Json> {
  const params = { category: "", end: 9, slug, start: 0 };

  const result = await evaluate(parse(query, { params }), {
    dataset,
    params,
  });

  // SAFETY: groq-js evaluates a projection over a JSON dataset to JSON.
  return (await result.get()) as Json;
}

/** Every path in `value` that ends in the key `unread`. */
function unreadPaths(value: Json, path = "$"): string[] {
  if (Array.isArray(value)) {
    return value.flatMap((item, i) => unreadPaths(item, `${path}[${i}]`));
  }

  if (value instanceof Object) {
    return Object.entries(value).flatMap(([key, child]) =>
      key === "unread"
        ? [`${path}.${key}`]
        : unreadPaths(child, `${path}.${key}`),
    );
  }

  return [];
}

const contentQueries: [string, string, string][] = [
  ["queryHomePageData", queryHomePageData, ""],
  ["querySlugPageData", querySlugPageData, "/about"],
  ["queryBlogIndexPage", queryBlogIndexPage, ""],
  ["queryBlogSlugPageData", queryBlogSlugPageData, "/blog/post"],
  ["queryAllBlogDataForSearch", queryAllBlogDataForSearch, ""],
];

describe("content queries list their fields", () => {
  it.each(contentQueries)(
    "%s returns no field nothing reads",
    async (_name, query, slug) => {
      const data = await run(query, slug);

      expect(data).not.toBeNull();
      expect(unreadPaths(data)).toStrictEqual([]);
    },
  );

  it("keeps every field the page builder renderers read", async () => {
    const data = await run(querySlugPageData, "/about");

    expect(data).toMatchObject({ _id: "page", _type: "page", title: "About" });
    expect(data).toHaveProperty("pageBuilder");
    expect(data).toMatchObject({
      pageBuilder: [
        {
          _key: "cta",
          _type: "cta",
          eyebrow: "Eyebrow",
          title: "CTA",
          richText: [{ _key: "p" }],
          buttons: [{ _key: "b", text: "Go", href: "https://example.com" }],
          usedByTeams: {
            title: "Teams",
            logos: [
              {
                _key: "l",
                _type: "usedByTeamsLogo",
                href: "https://example.com",
                openInNewTab: true,
                image: {},
              },
            ],
          },
        },
        {
          _key: "hero",
          badge: "Badge",
          title: "Hero",
          richText: [{}],
          buttons: [{ _key: "hb", text: "Start" }],
          video: {
            light: { mediaType: "sanity", poster: { alt: "Alt" } },
            dark: {
              mediaType: "mux",
              mux: {
                playbackId: "pb",
                policy: "public",
                aspectRatio: "16:9",
                status: "ready",
                thumbTime: 2,
                title: "clip.mp4",
              },
              poster: { alt: "Alt" },
            },
          },
        },
        {
          _key: "split",
          title: "Split",
          subtitle: "Sub",
          image: { alt: "Alt" },
        },
        {
          _key: "faq",
          eyebrow: "FAQ",
          title: "FAQ",
          subtitle: "Sub",
          categories: [
            {
              _key: "cat",
              title: "General",
              faqs: [{ _id: "faq", title: "What is it?", richText: [{}] }],
            },
          ],
          link: {
            title: "More",
            description: "Read more",
            href: "https://example.com",
          },
        },
        {
          _key: "cards",
          eyebrow: "Cards",
          title: "Cards",
          richText: [{}],
          cards: [
            {
              _key: "c",
              _type: "featureCardIcon",
              icon: "star",
              title: "Card",
              richText: [{}],
            },
          ],
        },
        { _key: "logos", _type: "logoCloud" },
        {
          _key: "logos2",
          logos: [
            {
              _key: "l",
              _type: "logoCloudItem",
              href: "https://example.com",
              openInNewTab: true,
              image: {},
            },
          ],
        },
        {
          _key: "social",
          eyebrow: "Social",
          title: "Social",
          subtitle: "Sub",
          socials: [
            {
              _key: "s",
              _type: "socialGridItem",
              platform: "github",
              label: "GitHub",
              href: "https://example.com",
              openInNewTab: true,
              logo: { alt: "Alt" },
            },
          ],
        },
        {
          _key: "show",
          title: "Showcase",
          description: "Sites",
          items: [
            {
              _key: "i",
              siteName: "Site",
              url: "https://example.com",
              category: "Agency",
              screenshot: { alt: "Alt" },
              attributionLogo: { alt: "Alt" },
              featured: true,
            },
          ],
        },
        { _key: "rt", eyebrow: "RT", title: "RT", richText: [{}] },
        {
          _key: "video",
          eyebrow: "Video",
          title: "Video",
          caption: "Caption",
          richText: [{}],
          video: { autoPlay: true, loop: false },
        },
        {
          _key: "news",
          _type: "subscribeNewsletter",
          title: "News",
          testimonial: { authorName: "Ada", authorImage: { alt: "Alt" } },
        },
      ],
    });
  });

  it("keeps every field a blog post renders", async () => {
    await expect(
      run(queryBlogSlugPageData, "/blog/post"),
    ).resolves.toMatchObject({
      _id: "post",
      _type: "blog",
      _createdAt: post._createdAt,
      _updatedAt: post._updatedAt,
      title: "Post",
      description: "A post",
      slug: "/blog/post",
      publishedAt: "2026-01-01",
      updatedAt: "2026-01-03",
      authors: { _id: "author", name: "Ada", position: "Engineer" },
      image: { alt: "Alt" },
      richText: [{ _key: "p" }],
    });
  });
});

const seoQueries: [string, string, string][] = [
  ["queryHomePageSeo", queryHomePageSeo, ""],
  ["querySlugPageSeo", querySlugPageSeo, "/about"],
  ["queryBlogSlugPageSeo", queryBlogSlugPageSeo, "/blog/post"],
  ["queryBlogIndexPage", queryBlogIndexPage, ""],
];

describe("metadata queries", () => {
  it.each(seoQueries)(
    "%s carries every field seoFromDocument reads",
    async (_name, query, slug) => {
      const data = await run(query, slug);

      expect(data).toMatchObject({ ...seo, ogImage });
      expect(data).toHaveProperty("title");
      expect(data).toHaveProperty("description");
      expect(data).toHaveProperty("_id");
      expect(data).toHaveProperty("_type");
    },
  );

  it.each(seoQueries.slice(0, 3))(
    "%s skips the page body",
    async (_name, query, slug) => {
      const data = await run(query, slug);

      expect(data).not.toHaveProperty("pageBuilder");
      expect(data).not.toHaveProperty("richText");
      expect(unreadPaths(data)).toStrictEqual([]);
    },
  );
});

describe("the /blog.md post list", () => {
  it("returns only the title and slug of each listed post", async () => {
    await expect(run(queryBlogPostLinks)).resolves.toStrictEqual([
      { title: "Post", slug: "/blog/post" },
    ]);
  });
});
