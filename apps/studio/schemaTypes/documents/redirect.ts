import { TrendingUpDown } from "lucide-react";
import type { SanityClient, SlugValue } from "sanity";
import { defineField, defineType, getDraftId, getPublishedId } from "sanity";

import { API_VERSION } from "@/utils/constant";

interface Redirect {
  source: SlugValue;
  destination: SlugValue;
  permanent: boolean;
  status: string;
}

async function validateRedirectLoop(
  client: SanityClient,
  {
    slug,
    _id,
  }: {
    _id: string;
    slug: string;
  },
) {
  const id = getPublishedId(_id);
  const draftId = getDraftId(_id);

  const existingRedirect = await client.fetch<Redirect[]>(
    `*[_type == "redirect" && !(_id in $ids) && (source.current == $slug ||  destination.current == $slug)]`,
    { slug, ids: [id, draftId] },
  );

  return existingRedirect.length > 0;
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

          if (!(value && source)) {
            return "Can't be blank";
          }

          if (!source.startsWith("/")) {
            return "The path must start with a /";
          }

          // SAFETY: a redirect's `destination` field is a slug.
          // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- a redirect's `destination` field is a slug
          const destination = (document?.destination as SlugValue | undefined)
            ?.current;

          if (source === destination) {
            return "Source and destination cannot be the same URL";
          }

          const client = getClient({ apiVersion: API_VERSION });

          const existingRedirect = await validateRedirectLoop(client, {
            _id: document?._id || "",
            slug: source,
          });

          if (existingRedirect) {
            return "This would create a redirect loop - a redirect already exists from the source";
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

          if (!(value && destination)) {
            return "Can't be blank";
          }

          if (!destination.startsWith("/")) {
            return "The path must start with a /";
          }

          // SAFETY: a redirect's `source` field is a slug.
          // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- a redirect's `source` field is a slug
          const source = (document?.source as SlugValue | undefined)?.current;

          if (destination === source) {
            return "Source and destination cannot be the same URL";
          }

          const client = getClient({ apiVersion: API_VERSION });

          const existingRedirect = await validateRedirectLoop(client, {
            _id: document?._id || "",
            slug: destination,
          });

          if (existingRedirect) {
            return "This would create a redirect loop - a redirect already exists from the destination";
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
      subtitle: `${permanent ? "Permanent" : "Temporary"}, ${status}`,
      media: TrendingUpDown,
    }),
  },
});
