import { defineField } from "sanity";

import { GROUP } from "@/utils/constant";

const seoNoIndexField = defineField({
  name: "seoNoIndex",
  type: "boolean",
  title: "Do Not Index This Page",
  description: "If checked, this content won't be indexed by search engines.",
  initialValue: () => false,
  group: GROUP.SEO,
});

export const seoFields = [
  defineField({
    name: "seoTitle",
    type: "string",
    title: "SEO Meta Title Override",
    description:
      "This will override the meta title. If left blank it will inherit the page title.",
    group: GROUP.SEO,
  }),
  defineField({
    name: "seoDescription",
    type: "text",
    title: "SEO Meta Description Override",
    description:
      "This will override the meta description. If left blank it will inherit the description from the page description.",
    rows: 2,
    validation: (rule) => rule.max(160).warning("No more than 160 characters"),
    group: GROUP.SEO,
  }),
  defineField({
    name: "seoImage",
    type: "image",
    title: "SEO Image Override",
    description:
      "This will override the main image. If left blank it will inherit the image from the main image.",
    group: GROUP.SEO,
    options: {
      hotspot: true,
    },
  }),
  seoNoIndexField,
  defineField({
    name: "seoHideFromLists",
    type: "boolean",
    title: "Hide From Lists",
    description: "If checked, this content won't appear in any list pages.",
    initialValue: () => false,
    group: GROUP.SEO,
  }),
];

/**
 * The SEO fields of the home page and blog index: no "Hide From Lists", which
 * no list reads for them, and "Do Not Index" hidden until it is set. It stays
 * in the schema so an API write still reaches the page's robots tag and keeps
 * the page out of the sitemap, and once set, editors can see why and undo it.
 */
export const singletonSeoFields = [
  ...seoFields.filter(
    (field) => !["seoNoIndex", "seoHideFromLists"].includes(field.name),
  ),
  defineField({ ...seoNoIndexField, hidden: ({ value }) => !value }),
];
