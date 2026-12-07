import { HeroBlock } from "@workspace/sanity-blocks/hero/index";
import { renderToStaticMarkup } from "react-dom/server";

import { READY_MUX } from "../internal/testing/fixtures";

// Everything handed to a client component is serialized into the page. Record
// those props instead of rendering the player.
const clientProps: unknown[] = [];
vi.mock("./hero-video", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./hero-video")>()),
  HeroVideo: (props: unknown) => {
    clientProps.push(props);
    return null;
  },
  HeroVideoToggle: (props: unknown) => {
    clientProps.push(props);
    return null;
  },
}));

type MediaType = "mux" | "mux-mp4" | undefined;

function clientPayload(policy: string, mediaType: MediaType) {
  clientProps.length = 0;
  renderToStaticMarkup(
    <HeroBlock
      title="Hero"
      video={{
        light: { mediaType, mux: { ...READY_MUX, policy } },
        dark: { mediaType, mux: { ...READY_MUX, policy } },
      }}
    />
  );
  expect(clientProps.length).toBeGreaterThan(0);
  return JSON.stringify(clientProps);
}

// Blank `mediaType` infers the path from the variant, so it is a path too.
const PATHS: MediaType[] = ["mux", "mux-mp4", undefined];
const CASES = PATHS.flatMap((mediaType) =>
  ["signed", "drm"].map((policy) => ({ mediaType, policy }))
);

test.each(CASES)(
  "a $policy playback ID never reaches the client ($mediaType)",
  ({ mediaType, policy }) => {
    expect(clientPayload(policy, mediaType)).not.toContain(
      READY_MUX.playbackId
    );
  }
);

test.each(PATHS)(
  "a public playback ID still reaches the player (%s)",
  (mediaType) => {
    expect(clientPayload("public", mediaType)).toContain(READY_MUX.playbackId);
  }
);
