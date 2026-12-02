import { TrendingUpDown } from "lucide-react";
import type { SanityClient, SlugValue } from "sanity";
import { defineField, defineType, getDraftId, getPublishedId } from "sanity";

import { API_VERSION } from "@/utils/constant";

import {
  findRedirectLoop,
  isSourceTaken,
  type RedirectPair,
  validateRedirectDestination,
  validateRedirectPath,
} from "./redirect-rules";

interface RedirectDocument {
  _id?: string;
  source?: SlugValue;
  destination?: SlugValue;
}

// Every other redirect, without this document's own draft, published and
// release copies.
const OTHER_REDIRECTS_FILTER = `_type == "redirect" && !(_id in [$draft, $published]) && !sanity::versionOf($published)`;

function idsOf(document: RedirectDocument | undefined) {
  const published = getPublishedId(document?._id ?? "");
  return { draft: getDraftId(published), published };
}

// Inactive redirects count too: turning one back on would clash.
function otherSources(
  client: SanityClient,
  document: RedirectDocument | undefined
) {
  return client.fetch<RedirectPair[]>(
    `*[${OTHER_REDIRECTS_FILTER} && defined(source.current)]{ "source": source.current, "destination": destination.current }`,
    idsOf(document)
  );
}

// Only active redirects reach Next, so only they can form a loop. Turning
// one back on re-runs this check on it.
function otherActiveRedirects(
  client: SanityClient,
  document: RedirectDocument | undefined
) {
  return client.fetch<RedirectPair[]>(
    `*[${OTHER_REDIRECTS_FILTER} && status == "active" && defined(source.current) && defined(destination.current)]{ "source": source.current, "destination": destination.current }`,
    idsOf(document)
  );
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
          const pathError = validateRedirectPath(source);
          if (pathError !== true) {
            return pathError;
          }
          const redirect = document as RedirectDocument | undefined;
          if (source === redirect?.destination?.current) {
            return "Source and destination cannot be the same URL";
          }
          const client = getClient({ apiVersion: API_VERSION });
          const existing = await otherSources(client, redirect);
          if (isSourceTaken(source, existing)) {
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
          const redirect = document as RedirectDocument | undefined;
          const source = redirect?.source?.current;
          const destinationError = validateRedirectDestination(
            destination,
            source
          );
          if (destinationError !== true) {
            return destinationError;
          }
          if (!source || destination === source) {
            return true;
          }
          const client = getClient({ apiVersion: API_VERSION });
          const existing = await otherActiveRedirects(client, redirect);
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
    prepare: ({ title, subtitle, permanent, status }) => ({
      title: `${title ?? "Untitled"} to ${subtitle ?? "Untitled"}`,
      subtitle: `${permanent === "true" ? "Permanent" : "Temporary"}, ${status}`,
      media: TrendingUpDown,
    }),
  },
});
