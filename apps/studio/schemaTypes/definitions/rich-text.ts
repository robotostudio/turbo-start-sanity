import { richTextMembers } from "@workspace/sanity-blocks/internal/sanity-rich-text";
import { defineType } from "sanity";

// Reuse the shared portable-text members from @workspace/sanity-blocks instead
// of redefining them (notably the code block) here.
export const richText = defineType({
  name: "richText",
  type: "array",
  of: richTextMembers,
});

export {
  definePortableTextField as customRichText,
  portableTextMemberTypes as memberTypes,
} from "@workspace/sanity-blocks/internal/sanity-rich-text";
