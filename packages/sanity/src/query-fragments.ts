// GROQ fragments shared by the queries in query.ts. Page builder block
// projections stay in query.ts, beside pageBuilderFragment; the image and
// rich-text fragments live with the blocks that read them.

import { imageFields } from "@workspace/sanity-blocks/internal/groq-fragments";

export const imageFragment = /* groq */ `
  image {
    ${imageFields}
  }
`;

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

export const buttonsFragment = /* groq */ `
  buttons[]{
    text,
    variant,
    _key,
    _type,
    "openInNewTab": url.openInNewTab,
    "href": select(
      url.type == "internal" => url.internal->slug.current,
      url.type == "external" => url.external,
      url.href
    ),
  }
`;
