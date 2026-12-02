import { lucideIconPicker } from "@robotostudio/sanity-plugin-lucide-icon-picker";
import { assist } from "@sanity/assist";
import { visionTool } from "@sanity/vision";
import { unsplashImageAsset } from "sanity-plugin-asset-source-unsplash";
import { media } from "sanity-plugin-media";
import { muxInput } from "sanity-plugin-mux-input";
import { structureTool } from "sanity/structure";

import { presentation } from "@/plugins/presentation-tool";
import { presentationUrl } from "@/plugins/presentation-url";
import { structure } from "@/structure";

export const studioPlugins = [
  presentation,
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
];
