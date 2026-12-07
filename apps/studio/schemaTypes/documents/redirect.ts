import { TrendingUpDown } from "lucide-react";
import type { SlugValue } from "sanity";
import {
  defineField,
  defineType,
  getDraftId,
  getPublishedId,
  getVersionFromId,
} from "sanity";

import { API_VERSION } from "@/utils/constant";

import {
  ACTIVE_REDIRECTS_QUERY,
  findRedirectLoop,
  SOURCE_TAKEN_QUERY,
  validateRedirectDestination,
  validateRedirectSource,
} from "./redirect-rules";
import type { RedirectPair } from "./redirect-rules";

interface RedirectDocument {
  _id?: string;
  source?: SlugValue;
  destination?: SlugValue;
}

function idsOf(document: RedirectDocument | undefined) {
  const published = getPublishedId(document?._id || "");

  return { draft: getDraftId(published), published };
}

export const redirect = defineType({
  name: "redirect",
  type: "document",
  title: "Redirect",
  description: "Redirect for next.config.js",
  icon: TrendingUpDown,
  fields: [
    defineField({
      name: "status",
      type: "string",
      description: "Enable or disable this redirect",
      options: {
        list: [
          { title: "Active", value: "active" },
          { title: "Inactive", value: "inactive" },
        ],
        layout: "radio",
      },
      initialValue: () => "active",
    }),
    defineField({
      name: "source",
      type: "slug",
      description: "The path to redirect from",
      options: {
        isUnique: () => true,
      },
      validation: (rule) => [
        rule.required(),
        rule.custom<SlugValue>(async (value, { document, getClient }) => {
          const source = value?.current;

          if (!source) {
            return "Can't be blank";
          }

          const pathError = validateRedirectSource(source);

          if (pathError !== true) {
            return pathError;
          }

          // SAFETY: this validator runs on redirect documents, whose fields are RedirectDocument's.
          const current = document as RedirectDocument | undefined;

          if (source === current?.destination?.current) {
            return "Source and destination cannot be the same URL";
          }

          const client = getClient({ apiVersion: API_VERSION });

          const taken = await client.fetch<number>(SOURCE_TAKEN_QUERY, {
            ...idsOf(current),
            source,
          });

          if (taken > 0) {
            return "Another redirect already starts from this URL. Edit that redirect instead.";
          }

          return true;
        }),
      ],
    }),
    defineField({
      name: "destination",
      type: "slug",
      description: "The path to redirect to",
      options: {
        isUnique: () => true,
      },
      validation: (rule) => [
        rule.required(),
        rule.custom<SlugValue>(async (value, { getClient, document }) => {
          const destination = value?.current;

          if (!destination) {
            return "Can't be blank";
          }

          // SAFETY: this validator runs on redirect documents, whose fields are RedirectDocument's.
          const current = document as RedirectDocument | undefined;
          const source = current?.source?.current;
          const destinationError = validateRedirectDestination(destination);

          if (destinationError !== true) {
            return destinationError;
          }

          if (!source || destination === source) {
            return true;
          }

          const client = getClient({ apiVersion: API_VERSION });

          const existing = await client.fetch<RedirectPair[]>(
            ACTIVE_REDIRECTS_QUERY,
            {
              ...idsOf(current),
              release: getVersionFromId(current._id || "") || "",
            },
          );

          const loop = findRedirectLoop({ source, destination }, existing);

          if (loop) {
            return `This would send visitors round in a loop: ${loop.join(" to ")}. Pick a destination that doesn't lead back to the source.`;
          }

          return true;
        }),
      ],
    }),
    defineField({
      name: "permanent",
      type: "string",
      description:
        "Whether this is a permanent (301) or temporary (302) redirect",
      options: {
        list: [
          { title: "Permanent (301)", value: "true" },
          { title: "Temporary (302)", value: "false" },
        ],
        layout: "radio",
      },
      initialValue: () => "true",
    }),
  ],
  preview: {
    select: {
      title: "source.current",
      subtitle: "destination.current",
      permanent: "permanent",
      status: "status",
    },
    prepare: ({
      title,
      subtitle,
      permanent,
      status,
    }: {
      title?: string;
      subtitle?: string;
      permanent?: string;
      status?: string;
    }) => ({
      title: `${title || "Untitled"} to ${subtitle || "Untitled"}`,
      subtitle: `${permanent === "true" ? "Permanent" : "Temporary"}, ${status}`,
      media: TrendingUpDown,
    }),
  },
});
