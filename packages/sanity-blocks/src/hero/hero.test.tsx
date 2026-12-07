import { HeroBlock } from "@workspace/sanity-blocks/hero/index";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";

import { READY_MUX } from "../internal/testing/fixtures";

// The flag arms plain-string typing, honoured only where the element's one
// child is that text. Portable Text is armed by span path, so the intro stays
// unflagged: a whole paragraph is not one string.
test("the HeroBlock flags its heading and badge, and nothing else, for inline edits", () => {
  const html = renderToStaticMarkup(
    <HeroBlock
      badge="New"
      isFirst
      richText={[
        {
          _type: "block",
          _key: "block-1",
          children: [{ _type: "span", text: "Intro copy." }],
        },
      ]}
      title="Type here"
    />,
  );

  expect(html).toMatch(/<h1[^>]*data-inline-edit[^>]*>Type here<\/h1>/u);
  expect(html).toMatch(/<span[^>]*data-inline-edit[^>]*>New<\/span>/u);
  expect(html.match(/data-inline-edit/gu)).toHaveLength(2);
});

test("the HeroBlock renders the title and button content", () => {
  const html = renderToStaticMarkup(
    <HeroBlock
      badge="New"
      title="Ship shared Sanity blocks"
      richText={[
        {
          _type: "block",
          _key: "block-1",
          children: [
            { _type: "span", text: "Reusable frontend and schema code." },
          ],
        },
      ]}
      buttons={[
        {
          _key: "btn-1",
          href: "https://example.com",
          text: "Start now",
        },
      ]}
    />,
  );

  expect(html).toMatch(/Ship shared Sanity blocks/u);
  expect(html).toMatch(/Start now/u);
  expect(html).toMatch(/New/u);
});

test("the HeroBlock renders without image when not provided", () => {
  const html = renderToStaticMarkup(<HeroBlock title="No image test" />);

  expect(html).toMatch(/No image test/u);
});

// The leading hero's page-builder wrapper is `display: contents`, which
// measures 0x0 in the visual editing overlay. Both of the boxes it renders
// instead have to carry the attribute: one resolving to the page-builder array
// rather than the block makes that half refuse to drag.
test("leading HeroBlock puts the visual editing attribute on both boxes", () => {
  const html = renderToStaticMarkup(
    <HeroBlock dataSanity="drag-me" isFirst title="Pinned" />,
  );

  expect(html.match(/data-sanity="drag-me"/gu)).toHaveLength(2);
  // Anchored on the banner box's `hero-park` class, not `sticky`: it pins only
  // from `lg` up, so matching a bare `sticky` misses it.
  expect(html).toMatch(/<div[^>]*hero-park[^>]*data-sanity="drag-me"/u);
});

test("the HeroBlock falls back to the Mux still when no picture is set", () => {
  const html = renderToStaticMarkup(
    <HeroBlock isFirst title="H" video={{ light: { mux: READY_MUX } }} />,
  );

  expect(html).toContain("https://image.mux.com/abc123/thumbnail.webp");
});

test("the HeroBlock renders one still per theme only when they differ", () => {
  const shared = renderToStaticMarkup(
    <HeroBlock
      isFirst
      title="H"
      video={{ light: { mux: READY_MUX }, dark: { mux: READY_MUX } }}
    />,
  );

  expect(shared.match(/dark:hidden/gu)).toBeNull();

  const split = renderToStaticMarkup(
    <HeroBlock
      isFirst
      title="H"
      video={{
        light: { mux: READY_MUX },
        dark: { mux: { ...READY_MUX, playbackId: "def456" } },
      }}
    />,
  );

  expect(split).toContain("dark:hidden");
  expect(split).toContain("def456");
});

// The two delivery paths have to be selectable on the same site, or the
// comparison pages measure nothing. `HeroVideo` renders only in the browser,
// so the server render carries the still only — which is exactly what must
// differ: a hero served from Sanity must never reach image.mux.com for its
// poster.
test("a sanity-delivered hero does not borrow the Mux still", () => {
  const html = renderToStaticMarkup(
    <HeroBlock
      isFirst
      title="H"
      video={{
        light: {
          mediaType: "sanity",
          mux: READY_MUX,
          webm: "https://cdn.sanity.io/files/p/d/hero.webm",
        },
      }}
    />,
  );

  expect(html).not.toContain("image.mux.com");
});

test("a mux-delivered hero still falls back to the Mux still", () => {
  const html = renderToStaticMarkup(
    <HeroBlock
      isFirst
      title="H"
      video={{ light: { mediaType: "mux", mux: READY_MUX } }}
    />,
  );

  expect(html).toContain("https://image.mux.com/abc123/thumbnail.webp");
});

// A hero authored before the toggle has no `mediaType` at all. It must keep
// rendering from whichever path it actually carries.
test("a hero with no mediaType keeps rendering from what it carries", () => {
  const files = renderToStaticMarkup(
    <HeroBlock
      isFirst
      title="H"
      video={{ light: { webm: "https://cdn.sanity.io/files/p/d/hero.webm" } }}
    />,
  );

  expect(files).not.toContain("image.mux.com");

  const mux = renderToStaticMarkup(
    <HeroBlock isFirst title="H" video={{ light: { mux: READY_MUX } }} />,
  );

  expect(mux).toContain("image.mux.com");
});

// Only the hero at the top of the page owns the page's one h1. A hero lower
// down titles its section like every other block, and an untitled hero
// renders no empty heading at all.
test("heroBlock is the h1 only when it leads the page", () => {
  const first = renderToStaticMarkup(<HeroBlock isFirst title="Top" />);
  const later = renderToStaticMarkup(<HeroBlock title="Lower" />);

  expect(first).toMatch(/<h1[^>]*>Top<\/h1>/u);
  expect(later).not.toContain("<h1");
  expect(later).toMatch(/<h2[^>]*>Lower<\/h2>/u);
});

test("heroBlock renders no heading without a title", () => {
  const html = renderToStaticMarkup(<HeroBlock isFirst title={null} />);

  expect(html).not.toMatch(/<h[12][\s>]/u);
});

// Only the leading hero's poster can be the LCP. A hero lower down that still
// asked for high priority would compete with the real LCP for bandwidth.
test("only the leading hero's poster loads eagerly at high priority", () => {
  const video = {
    light: {
      poster: {
        id: "image-abc123def456-1440x900-jpg",
        preview: "data:image/svg+xml;base64,AAAA",
      },
    },
  };

  const first = renderToStaticMarkup(
    <HeroBlock isFirst title="Top" video={video} />,
  );

  const later = renderToStaticMarkup(<HeroBlock title="Lower" video={video} />);

  expect(first).toContain('fetchPriority="high"');
  expect(first).toContain('loading="eager"');
  expect(later).not.toContain('fetchPriority="high"');
  expect(later).not.toContain('loading="eager"');
});

// The server cannot know the theme, so in dark mode the LCP is the dark
// poster. It stays lazy (no wasted download in light mode), but it must not
// wait for hydration either: no LQIP preview that hides the real <img>.
test("the leading hero's dark poster paints without waiting for hydration", () => {
  const poster = (id: string) => ({
    poster: { id, preview: "data:image/svg+xml;base64,AAAA" },
  });

  const video = {
    light: poster("image-aaa111-1440x900-jpg"),
    dark: poster("image-bbb222-1440x900-jpg"),
  };

  const first = renderToStaticMarkup(
    <HeroBlock isFirst title="Top" video={video} />,
  );

  const later = renderToStaticMarkup(<HeroBlock title="Lower" video={video} />);

  expect(first).not.toContain("data-lqip");
  expect(first).not.toContain("opacity:0");
  // Still lazy: eager would make light mode download the dark still too.
  expect(first).toContain('loading="lazy"');
  expect(later.match(/data-lqip/gu)).toHaveLength(2);
});
