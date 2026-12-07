import { at, defineMigration, setIfMissing } from "sanity/migrate";
import type { MigrationContext } from "sanity/migrate";

const VARIANTS = ["light", "dark"] as const;

interface HeroVariant {
  mediaType?: string;
  mux?: { asset?: { _ref?: string } };
}

interface Block {
  _key: string;
  _type: string;
  video?: Partial<Record<(typeof VARIANTS)[number], HeroVariant>>;
}

interface MuxAsset {
  _id: string;
  playbackId?: string;
  policy?: string;
  status?: string;
}

// Same test as `muxPlaybackId`, so the backfill matches what the site renders.
function isPlayable(asset: MuxAsset) {
  return (
    Boolean(asset.playbackId) &&
    asset.status !== "errored" &&
    asset.policy === "public"
  );
}

async function playableAssetIds(refs: string[], context: MigrationContext) {
  if (refs.length === 0) {
    return new Set<string>();
  }

  const assets = await context.client.fetch<MuxAsset[]>(
    `*[_id in $ids]{ _id, playbackId, status, "policy": data.playback_ids[id == ^.playbackId][0].policy }`,
    { ids: refs },
  );

  return new Set(assets.filter(isPlayable).map((asset) => asset._id));
}

// Optional. A blank `mediaType` is inferred by both the Studio and the site,
// so heroes authored before the toggle publish and render without this. Run it
// to pin the inferred value, and to catch the case the Studio cannot see: a
// signed or errored Mux asset, where the site falls back to the uploaded files.
export default defineMigration({
  title: "Backfill hero mediaType",
  documentTypes: ["page", "homePage", "blogIndex"],
  migrate: {
    async document(doc, context) {
      // SAFETY: this migration runs only on the document types listed above, whose `pageBuilder` is an array of blocks.
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- this migration runs only on the document types listed above, whose `pageBuilder` is an array of blocks
      const blocks = (doc as { pageBuilder?: Block[] }).pageBuilder ?? [];

      const missing = blocks
        .filter((block) => block._type === "hero")
        .flatMap((block) =>
          VARIANTS.map((variant) => ({
            block,
            variant,
            value: block.video?.[variant],
          })),
        )
        .filter(({ value }) => !!value && !value.mediaType);

      const refs = missing
        .map(({ value }) => value?.mux?.asset?._ref)
        .filter((ref): ref is string => Boolean(ref));

      const playable = await playableAssetIds(refs, context);

      return missing.map(({ block, variant, value }) => {
        const ref = value?.mux?.asset?._ref;

        return at(
          ["pageBuilder", { _key: block._key }, "video", variant, "mediaType"],
          setIfMissing(ref && playable.has(ref) ? "mux" : "sanity"),
        );
      });
    },
  },
});
