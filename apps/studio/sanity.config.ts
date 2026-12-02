import { defineConfig } from "sanity";

import { Logo } from "@/components/logo";
import { studioPlugins } from "@/plugins/studio-plugins";
import { schemaTypes, singletonTypes } from "@/schemaTypes/index";

const projectId = process.env.SANITY_STUDIO_PROJECT_ID || "";

const dataset = process.env.SANITY_STUDIO_DATASET || "production";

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
  plugins: studioPlugins,
  document: {
    newDocumentOptions: (prev, { creationContext }) => {
      const { type } = creationContext;

      if (type === "global") {
        return prev.filter(
          (template) => !hiddenTemplateIds.has(template.templateId),
        );
      }

      return prev;
    },
    actions: (prev, { schemaType }) => {
      if (!singletonTypeSet.has(schemaType)) {
        return prev;
      }

      return prev.filter(
        ({ action }) => !(action && singletonBlockedActions.has(action)),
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
          ...(props.slug && { slug: { current: props.slug, _type: "slug" } }),
          ...(props.title && { title: props.title }),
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
