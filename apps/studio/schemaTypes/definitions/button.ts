import { Command } from "lucide-react";
import { defineField, defineType } from "sanity";

import type { CustomUrlPreview } from "@/schemaTypes/definitions/custom-url";
import { capitalize, createRadioListLayout } from "@/utils/helper";

const buttonVariants = ["default", "secondary", "outline", "link"];

export const button = defineType({
  name: "button",
  type: "object",
  title: "Button",
  icon: Command,
  fields: [
    defineField({
      name: "variant",
      type: "string",
      description:
        "Choose the button's visual style - default is solid, secondary is the accent color, outline has a border, and link looks like regular text",
      initialValue: () => "default",
      options: createRadioListLayout(buttonVariants, {
        direction: "horizontal",
      }),
    }),
    defineField({
      name: "text",
      type: "string",
      title: "Button Text",
      description:
        "The text that appears on the button, like 'Learn More' or 'Get Started'",
    }),
    defineField({
      name: "url",
      type: "customUrl",
      title: "URL",
      description:
        "Where the button links to - can be an internal page or external website",
    }),
  ],
  preview: {
    select: {
      title: "text",
      variant: "variant",
      externalUrl: "url.external",
      urlType: "url.type",
      internalUrl: "url.internal.slug.current",
      openInNewTab: "url.openInNewTab",
    },
    prepare: ({
      title,
      variant,
      externalUrl,
      urlType,
      internalUrl,
      openInNewTab,
    }: CustomUrlPreview & { title?: string; variant?: string }) => {
      const url = urlType === "external" ? externalUrl : internalUrl;
      const newTabIndicator = openInNewTab === true ? " ↗" : "";

      return {
        title: title || "Untitled Button",
        subtitle: `${capitalize(variant || "default")} • ${url}${newTabIndicator}`,
      };
    },
  },
});
