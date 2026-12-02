import { blockSchemas } from "@workspace/sanity-blocks";
import { defineArrayMember, defineType } from "sanity";

export const pagebuilderBlockTypes = blockSchemas.map(({ name }) => ({
  type: name,
}));

export const pageBuilder = defineType({
  name: "pageBuilder",
  type: "array",
  of: pagebuilderBlockTypes.map((block) => defineArrayMember(block)),
  options: {
    insertMenu: {
      views: [
        {
          name: "grid",
          previewImageUrl: (schemaTypeName) => {
            const kebabCaseName = schemaTypeName
              .replaceAll(/([a-z])([A-Z])/gu, "$1-$2")
              .toLowerCase();

            const filePath = `/static/thumbnails/preview-${kebabCaseName}.png`;

            return filePath;
          },
        },
      ],
    },
  },
});
