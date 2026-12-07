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

function clientPayload(policy: string) {
  clientProps.length = 0;
  renderToStaticMarkup(
    <HeroBlock
      title="Hero"
      video={{
        light: { mediaType: "mux", mux: { ...READY_MUX, policy } },
        dark: { mediaType: "mux", mux: { ...READY_MUX, policy } },
      }}
    />
  );
  expect(clientProps.length).toBeGreaterThan(0);
  return JSON.stringify(clientProps);
}

test.each(["signed", "drm"])(
  "a %s playback ID never reaches the client",
  (policy) => {
    expect(clientPayload(policy)).not.toContain(READY_MUX.playbackId);
  }
);

test("a public playback ID still reaches the player", () => {
  expect(clientPayload("public")).toContain(READY_MUX.playbackId);
});
