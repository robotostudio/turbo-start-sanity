import { BlockHeader } from "@workspace/sanity-blocks/internal/block-header";
import type { RichTextValue } from "@workspace/sanity-blocks/internal/rich-text";
import { RichText } from "@workspace/sanity-blocks/internal/rich-text";
import type { JSX } from "react";

import { muxPlaybackId } from "../internal/mux";
import type { MuxVideoData } from "../internal/mux";
import { MuxVideo } from "../internal/mux-video";
import type { MuxVideoOptions } from "../internal/mux-video";

export interface VideoFeatureVideo extends MuxVideoOptions {
  asset?: MuxVideoData | null;
}

export interface VideoFeatureProps {
  caption?: string | null;
  eyebrow?: string | null;
  richText?: RichTextValue;
  title?: string | null;
  video?: VideoFeatureVideo | null;
}

const CAPTION_CLASS = "text-muted-foreground text-sm";

export function VideoFeature({
  caption,
  eyebrow,
  richText,
  title,
  video,
}: Readonly<VideoFeatureProps>): JSX.Element {
  // No upload, a failed encode and a deleted asset all land here. The copy
  // renders anyway: dropping the section would delete published text, hide the
  // block from Presentation, and disagree with its own Markdown.
  const hasVideo = Boolean(muxPlaybackId(video?.asset));

  return (
    <section className="block-section">
      <div className="container grid gap-10">
        <BlockHeader eyebrow={eyebrow} title={title}>
          <RichText
            className="max-w-2xl body-text text-muted-foreground"
            richText={richText}
          />
        </BlockHeader>
        {hasVideo ? (
          <figure className="grid gap-3">
            <MuxVideo options={video} title={title} video={video?.asset} />
            {caption && (
              <figcaption className={CAPTION_CLASS} data-inline-edit>
                {caption}
              </figcaption>
            )}
          </figure>
        ) : (
          // A figcaption with no figure content captions nothing, so the
          // caption stands as plain text until a video resolves.
          caption && (
            <p className={CAPTION_CLASS} data-inline-edit>
              {caption}
            </p>
          )
        )}
      </div>
    </section>
  );
}
