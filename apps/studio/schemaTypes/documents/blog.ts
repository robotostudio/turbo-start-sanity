import { BLOG_CATEGORY_OPTIONS } from "@workspace/sanity-blocks/internal/blog-categories";
import { FileText } from "lucide-react";
import { defineArrayMember, defineField, defineType } from "sanity";
import type { PreviewValue } from "sanity";

import { documentSlugField, imageWithAltField } from "@/schemaTypes/common";
import { GROUP, GROUPS } from "@/utils/constant";
import { ogFields } from "@/utils/og-fields";
import { seoFields } from "@/utils/seo-fields";

export const blog = defineType({
  name: "blog",
  type: "document",
  title: "Blog",
  description:
    "A blog post that will be published on the website. Add a title, description, author, and content to create a new article for readers.",
  icon: FileText,
  groups: GROUPS,
  orderings: [
    {
      title: "Published date, newest first",
      name: "publishedAtDesc",
      by: [{ field: "publishedAt", direction: "desc" }],
    },
    {
      title: "Published date, oldest first",
      name: "publishedAtAsc",
      by: [{ field: "publishedAt", direction: "asc" }],
    },
    {
      title: "Last updated, newest first",
      name: "updatedAtDesc",
      by: [{ field: "updatedAt", direction: "desc" }],
    },
  ],
  fields: [
    defineField({
      name: "title",
      type: "string",
      title: "Title",
      description: "The headline of your blog post that readers will see first",
      group: GROUP.MAIN_CONTENT,
      validation: (Rule) => Rule.required().error("A blog title is required"),
    }),
    defineField({
      name: "description",
      type: "text",
      title: "Description",
      description:
        "A short summary of what your blog post is about (appears in search results)",
      rows: 3,
      group: GROUP.MAIN_CONTENT,
      validation: (rule) => [
        rule
          .min(140)
          .warning(
            "The meta description should be at least 140 characters for optimal SEO visibility in search results",
          ),
        rule
          .max(160)
          .warning(
            "The meta description should not exceed 160 characters as it will be truncated in search results",
          ),
      ],
    }),
    documentSlugField("blog", {
      group: GROUP.MAIN_CONTENT,
    }),
    defineField({
      name: "authors",
      type: "array",
      title: "Authors",
      description: "Who wrote this blog post (select from existing authors)",
      of: [
        defineArrayMember({
          type: "reference",
          to: [
            {
              type: "author",
              options: {
                disableNew: true,
              },
            },
          ],
          options: {
            disableNew: true,
          },
        }),
      ],
      validation: (Rule) => [
        Rule.required(),
        Rule.max(1),
        Rule.min(1),
        Rule.unique(),
      ],
      group: GROUP.MAIN_CONTENT,
    }),
    defineField({
      name: "publishedAt",
      type: "date",
      title: "Published At",
      description:
        "The date when your blog post will appear to have been published",
      // YYYY-MM-DD from an ISO timestamp.
      initialValue: () => new Date().toISOString().slice(0, 10),
      group: GROUP.MAIN_CONTENT,
    }),
    defineField({
      name: "updatedAt",
      type: "date",
      title: "Updated At",
      description:
        "Set this when you make a meaningful change to the post, such as new information or a rewrite. Readers see it as the “Last updated” date. Leave it empty to use the date of the last edit.",
      group: GROUP.MAIN_CONTENT,
      validation: (Rule) =>
        Rule.min(Rule.valueOfField("publishedAt")).error(
          "The updated date can't be earlier than the published date",
        ),
    }),
    defineField({
      name: "featured",
      type: "boolean",
      title: "Feature this post",
      description:
        "Show this post in a large highlighted card at the top of the blog listing page, marked “Featured”.",
      initialValue: false,
      group: GROUP.MAIN_CONTENT,
    }),
    defineField({
      name: "category",
      type: "string",
      title: "Category",
      description:
        "The topic this post belongs to. Used to group and filter posts in the sidebar on the blog listing page.",
      group: GROUP.MAIN_CONTENT,
      options: {
        list: BLOG_CATEGORY_OPTIONS,
        layout: "dropdown",
      },
    }),
    imageWithAltField({
      title: "Image",
      description:
        "The main picture that will appear at the top of your blog post and in previews",
      group: GROUP.MAIN_CONTENT,
      validation: (Rule) => Rule.required(),
    }),
    defineField({
      name: "richText",
      type: "richText",
      description:
        "The main content of your blog post with text, images, and formatting",
      group: GROUP.MAIN_CONTENT,
    }),
    ...seoFields,
    ...ogFields,
  ],
  preview: {
    select: {
      title: "title",
      media: "image",
      isPrivate: "seoNoIndex",
      isHidden: "seoHideFromLists",
      slug: "slug.current",
      author: "authors.0.name",
      publishDate: "publishedAt",
    },
    prepare: ({
      title,
      media,
      isPrivate,
      isHidden,
      author,
      slug,
      publishDate,
    }: {
      title?: string;
      media?: PreviewValue["media"];
      isPrivate?: boolean;
      isHidden?: boolean;
      author?: string;
      slug?: string;
      publishDate?: string;
    }) => {
      let visibility = "🌎 Public";

      if (isPrivate === true) {
        visibility = "🔒 Private";
      } else if (isHidden === true) {
        visibility = "🙈 Hidden";
      }

      const authorInfo = author ? `✍️ ${author}` : "👻 No author";

      const dateInfo = publishDate
        ? `📅 ${new Date(publishDate).toLocaleDateString(undefined, { timeZone: "UTC" })}`
        : "⏳ Draft";

      return {
        title: title || "Untitled Blog",
        media,
        subtitle: `🔗 ${slug} | ${visibility} | ${authorInfo} | ${dateInfo}`,
      };
    },
  },
});
