export const imageFields = /* groq */ `
  "id": asset._ref,
  "preview": asset->metadata.lqip,
  "alt": coalesce(alt, asset->altText, caption),
  hotspot {
    x,
    y
  },
  crop {
    bottom,
    left,
    right,
    top
  }
`;

// A rich-text image's alt is the editor's alt, then the asset's alt text, or
// "" when marked decorative. No caption fallback: the caption already renders
// beside the image as its figcaption, so reusing it as alt makes screen
// readers say it twice.
const richTextImageFields = /* groq */ `
  "id": asset._ref,
  "preview": asset->metadata.lqip,
  "alt": select(decorative == true => "", coalesce(alt, asset->altText)),
  "caption": caption,
  hotspot {
    x,
    y
  },
  crop {
    bottom,
    left,
    right,
    top
  }
`;

export const imageFragment = /* groq */ `
  image {
    ${imageFields}
  }
`;

const customLinkFragment = /* groq */ `
  ...customLink{
    openInNewTab,
    "href": select(
      type == "internal" => internal->slug.current,
      type == "external" => external,
      "#"
    ),
  }
`;

export const markDefsFragment = /* groq */ `
  markDefs[]{
    ...,
    ${customLinkFragment}
  }
`;

export const richTextFragment = /* groq */ `
  richText[]{
    ...,
    _type == "block" => {
      ...,
      ${markDefsFragment}
    },
    _type == "image" => {
      ${richTextImageFields}
    },
    _type == "table" => {
      ...,
      rows[]{
        ...,
        cells[]{
          ...,
          value[]{
            ...,
            _type == "block" => {
              ...,
              ${markDefsFragment}
            }
          }
        }
      }
    }
  }
`;

export const buttonsFragment = /* groq */ `
  buttons[]{
    text,
    variant,
    _key,
    _type,
    "openInNewTab": url.openInNewTab,
    "href": select(
      url.type == "internal" => url.internal->slug.current,
      url.type == "external" => url.external,
      url.href
    ),
  }
`;

export const urlFragment = /* groq */ `
  "openInNewTab": url.openInNewTab,
  "href": select(
    url.type == "internal" => url.internal->slug.current,
    url.type == "external" => url.external,
    url.href
  )
`;

/**
 * `mux.video` holds only a reference; everything playable is on the asset.
 *
 * `policy` is the stored `playbackId`'s own, not `playback_ids[0]`'s: an asset
 * can list several. The projection on the asset puts it in scope so `^`
 * reaches its `playbackId`; `asset->data.playback_ids[id == ^.playbackId]`
 * would point `^` at the `mux.video` object instead and return null for every
 * video.
 */
export const muxVideoFields = /* groq */ `
  "playbackId": asset->playbackId,
  "policy": asset->{ "policy": data.playback_ids[id == ^.playbackId][0].policy }.policy,
  "aspectRatio": asset->data.aspect_ratio,
  "status": asset->status,
  "thumbTime": asset->thumbTime,
  "title": asset->filename
`;

/** The `muxVideoEmbedField` shape: the clip, plus how the editor wants it played. */
export const muxVideoEmbedFields = /* groq */ `
  asset {
    ${muxVideoFields}
  },
  autoPlay,
  loop
`;
