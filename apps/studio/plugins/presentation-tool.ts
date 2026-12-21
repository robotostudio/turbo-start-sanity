import { presentationTool } from "sanity/presentation";

import { mainDocuments } from "@/documents";
import { locations } from "@/location";
import { getPresentationUrl } from "@/utils/helper";

export const presentation = presentationTool({
  resolve: {
    locations,
    mainDocuments,
  },
  previewUrl: {
    initial: getPresentationUrl(),
    previewMode: {
      enable: "/api/presentation-draft",
    },
  },
});
