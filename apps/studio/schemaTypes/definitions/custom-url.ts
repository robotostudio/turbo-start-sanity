import { defineField, defineType } from "sanity";

import { createRadioListLayout, isValidUrl } from "@/utils/helper";

/** The link fields a preview selects from a `customUrl`. */
export interface CustomUrlPreview {
  externalUrl?: string;
  internalUrl?: string;
  openInNewTab?: boolean;
  urlType?: string;
}

/** The part of a `customUrl` value its fields' callbacks read. */
interface CustomUrlParent {
  type?: string;
}

const allLinkableTypes = [
  { type: "blog" },
  { type: "blogIndex" },
  { type: "page" },
];

export const customUrl = defineType({
  name: "customUrl",
  type: "object",
  description:
    "Configure a link that can point to either an internal page or external website",
  fields: [
    defineField({
      name: "type",
      type: "string",
      description:
        "Choose whether this link points to another page on your site (internal) or to a different website (external)",
      options: createRadioListLayout(["internal", "external"]),
      initialValue: () => "external",
      validation: (Rule) => Rule.required(),
    }),
    defineField({
      name: "openInNewTab",
      type: "boolean",
      title: "Open In New Tab",
      description:
        "When enabled, clicking this link will open the destination in a new browser tab instead of navigating away from the current page",
      initialValue: () => false,
    }),
    defineField({
      name: "external",
      type: "string",
      title: "URL",
      description:
        "Enter either a full web address (URL) starting with https:// for external sites, or a relative path like /about for internal pages",
      hidden: ({ parent }: { parent?: CustomUrlParent }) =>
        parent?.type !== "external",
      validation: (Rule) => [
        Rule.custom((value, { parent }) => {
          // SAFETY: Sanity passes the enclosing `customUrl` object (or nothing) as a field's parent.
          // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Sanity passes the enclosing `customUrl` object (or nothing) as a field's parent
          const type = (parent as CustomUrlParent | undefined)?.type;

          if (type === "external") {
            if (!value) {
              return "URL can't be empty";
            }

            const isValid = isValidUrl(value);

            if (!isValid) {
              return "Enter a http, https, mailto or tel address, or a relative path like /about";
            }
          }

          return true;
        }),
      ],
    }),
    defineField({
      name: "href",
      type: "string",
      description:
        "Technical field used internally to store the complete URL - you don't need to modify this",
      initialValue: () => "#",
      hidden: true,
      readOnly: true,
    }),
    defineField({
      name: "internal",
      type: "reference",
      description:
        "Select which page on your website this link should point to",
      options: { disableNew: true },
      hidden: ({ parent }: { parent?: CustomUrlParent }) =>
        parent?.type !== "internal",
      to: allLinkableTypes,
      validation: (rule) => [
        rule.custom((value, { parent }) => {
          // SAFETY: Sanity passes the enclosing `customUrl` object (or nothing) as a field's parent.
          // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Sanity passes the enclosing `customUrl` object (or nothing) as a field's parent
          const type = (parent as CustomUrlParent | undefined)?.type;

          if (type === "internal" && !value?._ref) {
            return "internal can't be empty";
          }

          return true;
        }),
      ],
    }),
  ],
  preview: {
    select: {
      externalUrl: "external",
      urlType: "type",
      internalUrl: "internal.slug.current",
      openInNewTab: "openInNewTab",
    },
    prepare({
      externalUrl,
      urlType,
      internalUrl,
      openInNewTab,
    }: CustomUrlPreview) {
      const url = urlType === "external" ? externalUrl : `${internalUrl}`;
      const newTabIndicator = openInNewTab === true ? " ↗" : "";

      return {
        title: `${urlType === "external" ? "External" : "Internal"} Link`,
        subtitle: `${url}${newTabIndicator}`,
      };
    },
  },
});
