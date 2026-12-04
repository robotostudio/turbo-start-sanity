import { evaluate, parse } from "groq-js";
import { describe, expect, it } from "vitest";

import { queryBlogSlugPageData } from "./query";

const asset = {
  _id: "image-abc-10x10-png",
  _type: "sanity.imageAsset",
  altText: "Alt from the Media Library",
};

function post(image: Record<string, unknown>) {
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

async function richTextImageAlt(
  image: Record<string, unknown>,
  imageAsset: Record<string, unknown> = asset
) {
  const tree = parse(queryBlogSlugPageData, { params: { slug: "post" } });
  const result = await evaluate(tree, {
    dataset: [imageAsset, post(image)],
    params: { slug: "post" },
  });
  const data = (await result.get()) as { richText: { alt: unknown }[] };
  return data.richText[0]?.alt;
}

describe("rich-text image alt in queryBlogSlugPageData", () => {
  it("uses the editor's alt", async () => {
    expect(await richTextImageAlt({ alt: "Editor alt" })).toBe("Editor alt");
  });

  it("falls back to the asset's alt text when the field is empty", async () => {
    expect(await richTextImageAlt({})).toBe("Alt from the Media Library");
  });

  it("is empty when decorative, even with alt text set", async () => {
    expect(await richTextImageAlt({ alt: "Ignored", decorative: true })).toBe(
      ""
    );
  });

  it("never falls back to the caption", async () => {
    const { altText: _, ...assetWithoutAltText } = asset;
    expect(
      await richTextImageAlt({ caption: "A caption" }, assetWithoutAltText)
    ).toBeNull();
  });
});
