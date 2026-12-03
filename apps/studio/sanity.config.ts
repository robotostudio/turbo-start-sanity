import { lucideIconPicker } from "@robotostudio/sanity-plugin-lucide-icon-picker";
import { assist } from "@sanity/assist";
import { visionTool } from "@sanity/vision";
import { defineConfig } from "sanity";
import { presentationTool } from "sanity/presentation";
import { structureTool } from "sanity/structure";
import { unsplashImageAsset } from "sanity-plugin-asset-source-unsplash";
import { media } from "sanity-plugin-media";
import { muxInput } from "sanity-plugin-mux-input";

import { Logo } from "@/components/logo";
import { mainDocuments } from "@/documents";
import { locations } from "@/location";
import { presentationUrl } from "@/plugins/presentation-url";
import { schemaTypes, singletonTypes } from "@/schemaTypes/index";
import { structure } from "@/structure";
import { getPresentationUrl } from "@/utils/helper";

const projectId = process.env.SANITY_STUDIO_PROJECT_ID ?? "";
const dataset = process.env.SANITY_STUDIO_DATASET ?? "production";
const title = process.env.SANITY_STUDIO_TITLE;

// Singletons plus plugin-owned types are never created from the global "new
// document" menu — they're reached through the structure or their plugin.
const hiddenTemplateIds = new Set([
  ...singletonTypes,
  "assist.instruction.context",
  "media.tag",
  "mux.videoAsset",
]);

// A singleton is one document the structure opens by a fixed id, and the
// queries pin that id. A copy would never be read, and a delete or unpublish
// blanks every page that reads it, so those actions are hidden on singletons.
const singletonTypeSet = new Set<string>(singletonTypes);
const singletonBlockedActions = new Set<string>([
  "duplicate",
  "delete",
  "unpublish",
  "unpublishVersion",
]);

export default defineConfig({
  name: "default",
  title,
  icon: Logo,
  projectId,
  dataset,
  releases: {
    enabled: true,
  },
  plugins: [
    presentationTool({
      resolve: {
        locations,
        mainDocuments,
      },
      previewUrl: {
        origin: getPresentationUrl(),
        previewMode: {
          enable: "/api/presentation-draft",
        },
      },
    }),
    structureTool({
      structure,
    }),
    presentationUrl(),
    visionTool(),
    lucideIconPicker(),
    unsplashImageAsset(),
    media(),
    // Plugin defaults: `video_quality: "plus"`, 1080p ceiling, public
    // playback. Uploads are billed, so choose per project — `basic` is
    // cheaper, `premium` plus `max_resolution_tier: "2160p"` unlocks 4K,
    // `static_renditions` adds downloadable MP4s. `tool: false` hides the
    // "Videos" tab this adds to the nav.
    muxInput(),
    assist(),
  ],
  document: {
    newDocumentOptions: (prev, { creationContext }) => {
      const { type } = creationContext;
      if (type === "global") {
        return prev.filter(
          (template) => !hiddenTemplateIds.has(template?.templateId)
        );
      }
      return prev;
    },
    actions: (prev, { schemaType }) => {
      if (!singletonTypeSet.has(schemaType)) {
        return prev;
      }
      return prev.filter(
        ({ action }) => !(action && singletonBlockedActions.has(action))
      );
    },
  },
  form: {
    components: {
      portableText: {
        plugins: (props) =>
          props.renderDefault({
            ...props,
            plugins: {
              ...props.plugins,
              table: { enabled: true },
            },
          }),
      },
    },
  },
  schema: {
    types: schemaTypes,
    templates: [
      {
        id: "nested-page-template",
        title: "Nested Page",
        schemaType: "page",
        value: (props: { slug?: string; title?: string }) => ({
          ...(props.slug
            ? { slug: { current: props.slug, _type: "slug" } }
            : {}),
          ...(props.title ? { title: props.title } : {}),
        }),
        parameters: [
          {
            name: "slug",
            type: "string",
          },
        ],
      },
    ],
  },
});
