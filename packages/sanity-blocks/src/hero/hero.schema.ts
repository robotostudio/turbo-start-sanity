import {
  buttonsField,
  definePortableTextField,
  muxVideoField,
} from "@workspace/sanity-blocks/internal/schema-fields";
import { Star } from "lucide-react";
import { defineField, defineType } from "sanity";
import type { FileValue, Reference } from "sanity";

import { HERO_MEDIA_TYPES, pickMediaType } from "./pick-media-type";
import type { HeroMediaType } from "./pick-media-type";

/** The radio label for each path. A path added to the list needs one here. */
const MEDIA_TYPE_TITLES: Record<HeroMediaType, string> = {
  mux: "Mux — one upload, adapts to the connection",
  "mux-mp4": "Mux as a single file — lighter, does not adapt",
  sanity: "Sanity — your own encoded files",
};

export interface HeroVariantValue {
  mediaType?: string;
  mux?: { asset?: Reference } | null;
  webm?: FileValue;
  hevc?: FileValue;
  mobileWebm?: FileValue;
}

/** Whether a variant carries any hand-encoded file, in any of the three slots. */
const hasFiles = (variant?: HeroVariantValue) =>
  Boolean(variant?.webm || variant?.hevc || variant?.mobileWebm);

/**
 * Absent on everything authored before this field existed, so a blank value is
 * inferred, not defaulted: the same `pickMediaType` rule `mediaTypeOf` uses to
 * render. The Studio sees only the Mux asset reference, not whether its
 * playback id is public, so a blank variant holding a signed or errored Mux
 * asset shows the Mux field here while the site falls back to the files.
 */
const selected = (variant?: HeroVariantValue) =>
  pickMediaType(variant?.mediaType, Boolean(variant?.mux?.asset));

/** Hides a field unless one of the listed paths is the one selected. */
const showFor =
  (...types: readonly string[]) =>
  (context: { parent?: HeroVariantValue }) =>
    !types.includes(selected(context.parent));

/** The path picker. Blank is valid: it infers from the variant's content. */
const mediaTypeField = () =>
  defineField({
    name: "mediaType",
    type: "string",
    title: "Video Source",
    description:
      "Where this background is served from. Mux encodes one upload for every device. Sanity serves the files you upload below, exactly as encoded.",
    // Measured: the hand-encoded set is smaller and sharper than either Mux
    // path on this hero — 2.02 MB at 3408x2160 against 2.92 MB at 1704x1080 —
    // and ships no player. Mux earns its place on video blocks an editor
    // uploads to often, not on the one clip that autoplays on every visit.
    initialValue: "sanity",
    options: {
      layout: "radio",
      list: HERO_MEDIA_TYPES.map((value) => ({
        title: MEDIA_TYPE_TITLES[value],
        value,
      })),
    },
    // Not required: blank is a valid value meaning "infer from the content",
    // which every hero authored before this field still carries.
  });

/**
 * One theme's worth of background, delivered one of two ways.
 *
 * Mux takes a single upload and encodes it for every device. The Sanity path
 * is the hand-encoded set it replaced — an AV1 `.webm` for most browsers, an
 * HEVC `.mp4` for Safari, and a smaller `.webm` for phones. Both are kept so
 * the two can be measured against each other on the same page.
 *
 * The picture covers the load, stands alone when there is no video, and falls
 * back to the clip's own opening frame when skipped.
 */
const videoVariantFields = () => [
  mediaTypeField(),
  muxVideoField({
    name: "mux",
    title: "Video",
    hidden: showFor("mux", "mux-mp4"),
  }),
  defineField({
    name: "webm",
    type: "file",
    title: "Video For Computers",
    description:
      "The .webm file, encoded as AV1. Most people see this one. The AV1 codec is declared to the browser so Safari skips it and takes the .mp4 instead — upload a VP9 .webm here and this hero may fall back to the .mp4 or just the poster image.",
    options: { accept: "video/webm" },
    hidden: showFor("sanity"),
  }),
  defineField({
    name: "hevc",
    type: "file",
    title: "Video For Apple Devices",
    description: "The .mp4 file. Macs, iPhones and iPads need this one.",
    options: { accept: "video/mp4" },
    hidden: showFor("sanity"),
  }),
  defineField({
    name: "mobileWebm",
    type: "file",
    title: "Video For Phones",
    description:
      "A smaller .webm, so phones do not have to download the big file. AV1, like the one above.",
    options: { accept: "video/webm" },
    hidden: showFor("sanity"),
  }),
  defineField({
    name: "poster",
    type: "image",
    title: "Picture",
    description:
      "Optional. Shown while the video loads, or on its own if you add no video.",
  }),
];

/**
 * Flags the one mistake the toggle makes possible: content uploaded to the
 * path that is not selected. Silent otherwise — a picture with no video at all
 * is a valid background.
 */
const checkVariant = (variant?: HeroVariantValue): true | string => {
  if (!variant) {
    return true;
  }

  const type = selected(variant);

  if (type !== "sanity" && !variant.mux?.asset && hasFiles(variant)) {
    return "Set to Mux, but only uploaded files are here. Upload a Mux video, or switch the source to Sanity.";
  }

  if (type === "sanity" && !hasFiles(variant) && variant.mux?.asset) {
    return "Set to Sanity, but only a Mux video is here. Upload the files, or switch the source to Mux.";
  }

  return true;
};

export const heroVideoField = defineField({
  name: "video",
  type: "object",
  title: "Background",
  description: "Add a video. If you have no video, add a picture instead.",
  options: { collapsible: true, collapsed: true },
  fields: [
    defineField({
      name: "light",
      type: "object",
      title: "Light Mode",
      description: "Shown in light mode.",
      options: { collapsible: true, collapsed: false },
      fields: videoVariantFields(),
      validation: (Rule) => Rule.custom(checkVariant).warning(),
    }),
    defineField({
      name: "dark",
      type: "object",
      title: "Dark Mode",
      description: "Optional. Leave empty to reuse the light mode background.",
      options: { collapsible: true, collapsed: false },
      fields: videoVariantFields(),
      validation: (Rule) => Rule.custom(checkVariant).warning(),
    }),
  ],
});

export const heroSchema = defineType({
  name: "hero",
  type: "object",
  title: "Hero",
  icon: Star,
  fields: [
    defineField({
      name: "badge",
      type: "string",
      title: "Badge",
      description:
        "Optional badge text displayed above the title, useful for highlighting new features or promotions",
    }),
    defineField({
      name: "title",
      type: "string",
      title: "Title",
      description:
        "The main heading text for the hero section that captures attention",
    }),
    definePortableTextField(["block"], {
      name: "richText",
      description:
        "The supporting paragraph shown beneath the title, introducing the page in a sentence or two",
    }),
    heroVideoField,
    buttonsField,
  ],
  preview: {
    select: {
      title: "title",
    },
    prepare: ({ title }: { title?: string }) => ({
      title,
      subtitle: "Hero Block",
    }),
  },
});
