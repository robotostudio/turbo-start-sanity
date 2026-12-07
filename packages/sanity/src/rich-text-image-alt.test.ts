import { evaluate, parse } from "groq-js";
import { describe, expect, it } from "vitest";

import { queryBlogSlugPageData } from "./query";

const asset = {
  _id: "image-abc-10x10-png",
  _type: "sanity.imageAsset",
  altText: "Alt from the Media Library",
};

interface ImageFields {
  alt?: string;
  caption?: string;
  decorative?: boolean;
}

interface ImageAsset {
  _id: string;
  _type: string;
  altText?: string;
}

function post(image: ImageFields) {
  return {
    _id: "post",
    _type: "blog",
    slug: { current: "post" },
    richText: [
      {
        _key: "img",
        _type: "image",
        asset: { _ref: asset._id, _type: "reference" },
        ...image,
      },
    ],
  };
}

async function blogPost(image: ImageFields, imageAsset: ImageAsset = asset) {
  const tree = parse(queryBlogSlugPageData, { params: { slug: "post" } });

  const result = await evaluate(tree, {
    dataset: [imageAsset, post(image)],
    params: { slug: "post" },
  });

  const data: unknown = await result.get();

  return data;
}

const withAlt = (alt: string | null) => ({ richText: [{ alt }] });

describe("rich-text image alt in queryBlogSlugPageData", () => {
  it("uses the editor's alt", async () => {
    await expect(blogPost({ alt: "Editor alt" })).resolves.toMatchObject(
      withAlt("Editor alt"),
    );
  });

  it("falls back to the asset's alt text when the field is empty", async () => {
    await expect(blogPost({})).resolves.toMatchObject(
      withAlt("Alt from the Media Library"),
    );
  });

  it("is empty when decorative, even with alt text set", async () => {
    await expect(
      blogPost({ alt: "Ignored", decorative: true }),
    ).resolves.toMatchObject(withAlt(""));
  });

  it("never falls back to the caption", async () => {
    const { altText: _, ...assetWithoutAltText } = asset;

    await expect(
      blogPost({ caption: "A caption" }, assetWithoutAltText),
    ).resolves.toMatchObject(withAlt(null));
  });
});
