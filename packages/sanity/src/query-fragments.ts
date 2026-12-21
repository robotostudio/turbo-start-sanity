// GROQ fragments shared by the queries in query.ts. Image, link, rich-text and
// button fragments live with the blocks in @workspace/sanity-blocks, so blocks,
// blog, navbar and footer share one copy.

import { imageFragment } from "@workspace/sanity-blocks/internal/groq-fragments";

export const blogAuthorFragment = /* groq */ `
  authors[0]->{
    _id,
    name,
    position,
    ${imageFragment}
  }
`;

export const blogCardFragment = /* groq */ `
  _type,
  _id,
  title,
  description,
  "slug":slug.current,
  category,
  ${imageFragment},
  publishedAt,
  ${blogAuthorFragment}
`;

// What `seoFromDocument` reads. The metadata queries fetch only this, so
// `generateMetadata` never pulls a page body into a second cache entry.
export const seoFields = /* groq */ `
  _id,
  _type,
  title,
  description,
  seoTitle,
  seoDescription,
  ogTitle,
  ogDescription,
  "ogImage": seoImage.asset->url + "?w=1200&h=630&fit=crop&fm=jpg&q=80",
  seoNoIndex
`;

// Every listed post, newest first: blog search and the `/blog.md` list.
export const publicBlogPosts = /* groq */ `*[_type == "blog" && defined(slug.current) && (seoHideFromLists != true)] | order(coalesce(publishedAt, _createdAt) desc, _createdAt desc)`;
