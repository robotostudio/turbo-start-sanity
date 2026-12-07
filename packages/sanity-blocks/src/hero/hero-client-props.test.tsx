import { HeroBlock } from "@workspace/sanity-blocks/hero/index";
import { renderToStaticMarkup } from "react-dom/server";
import { vi, test, expect } from "vitest";

import { READY_MUX } from "../internal/testing/fixtures";
import type * as HeroVideoModule from "./hero-video";
import type { HeroVideoData } from "./hero-video";

type ClientProps = Readonly<{ video?: HeroVideoData | null }>;

// Everything handed to a client component is serialized into the page. Record
// those props instead of rendering the player.
const clientProps: ClientProps[] = [];

// oxlint-disable-next-line roboto/no-module-mocking -- HeroBlock imports its client components directly; no seam to inject a recorder
vi.mock(import("./hero-video"), async (importOriginal) => ({
  ...(await importOriginal<typeof HeroVideoModule>()),
  HeroVideo: (props: ClientProps) => {
    clientProps.push(props);

    return null;
  },
  HeroVideoToggle: (props: ClientProps) => {
    clientProps.push(props);

    return null;
  },
}));

type MediaType = "mux" | "mux-mp4" | undefined;

type Mux = typeof READY_MUX | Omit<typeof READY_MUX, "policy">;

// `isFirst` picks the hero's layout, and each layout mounts its own toggle.
function clientPayload(mux: Mux, mediaType: MediaType, isFirst: boolean) {
  clientProps.length = 0;
  renderToStaticMarkup(
    <HeroBlock
      isFirst={isFirst}
      title="Hero"
      video={{ light: { mediaType, mux }, dark: { mediaType, mux } }}
    />,
  );

  // HeroVideo plus the toggle: both client components rendered.
  expect(clientProps).toHaveLength(2);

  return JSON.stringify(clientProps);
}

const { policy: _policy, ...NO_POLICY } = READY_MUX;

const WITHHELD: [string, Mux][] = [
  ["signed", { ...READY_MUX, policy: "signed" }],
  ["drm", { ...READY_MUX, policy: "drm" }],
  ["errored", { ...READY_MUX, status: "errored" }],
  ["no policy", NO_POLICY],
];

// Blank `mediaType` infers the path from the variant, so it is a path too.
const PATHS: MediaType[] = ["mux", "mux-mp4", undefined];

const LAYOUTS = [true, false];

const each = <T,>(rows: T[]) =>
  PATHS.flatMap((mediaType) =>
    LAYOUTS.flatMap((isFirst) =>
      rows.map((row) => ({ isFirst, mediaType, row })),
    ),
  );

test.each(each(WITHHELD))(
  "a withheld playback ID never reaches the client: $row.0, $mediaType, isFirst $isFirst",
  ({ isFirst, mediaType, row: [, mux] }) => {
    expect(clientPayload(mux, mediaType, isFirst)).not.toContain(
      READY_MUX.playbackId,
    );
  },
);

test.each(each([READY_MUX]))(
  "a public playback ID still reaches the player: $mediaType, isFirst $isFirst",
  ({ isFirst, mediaType, row }) => {
    expect(clientPayload(row, mediaType, isFirst)).toContain(
      READY_MUX.playbackId,
    );
  },
);
