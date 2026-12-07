import { muxVideoFields } from "@workspace/sanity-blocks/internal/groq-fragments";
import { evaluate, parse } from "groq-js";
import { describe, expect, it } from "vitest";

// An asset can carry several playback IDs. The plugin stores one of them as
// `playbackId`, and the policy that matters is that ID's, not the first one's.
const asset = (_id: string, playbackId: string, policies: string[]) => ({
  _id,
  _type: "mux.videoAsset",
  playbackId,
  status: "ready",
  data: {
    playback_ids: policies.map((policy) => ({
      id: `${_id}-${policy}`,
      policy,
    })),
  },
});

const dataset = [
  asset("signed-first", "signed-first-public", ["signed", "public"]),
  asset("public-first", "public-first-signed", ["public", "signed"]),
  asset("stale", "stale-gone", ["public"]),
  ...["signed-first", "public-first", "stale"].map((ref) => ({
    _id: `page-${ref}`,
    _type: "page",
    video: { _type: "mux.video", asset: { _type: "reference", _ref: ref } },
  })),
];

async function policyOf(ref: string) {
  const query = `*[_id == $id][0].video { ${muxVideoFields} }.policy`;

  const result = await evaluate(parse(query), {
    dataset,
    params: { id: `page-${ref}` },
  });

  const policy: unknown = await result.get();

  return policy;
}

describe("muxVideoFields policy", () => {
  it("reads the policy of the stored playback ID when it is not first", async () => {
    await expect(policyOf("signed-first")).resolves.toBe("public");
  });

  it("does not take the first policy when the stored ID is signed", async () => {
    await expect(policyOf("public-first")).resolves.toBe("signed");
  });

  it("is null when the stored ID is no longer listed", async () => {
    await expect(policyOf("stale")).resolves.toBeNull();
  });
});
