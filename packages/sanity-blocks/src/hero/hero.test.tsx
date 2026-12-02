import { HeroBlock } from "@workspace/sanity-blocks/hero/index";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";

// The flag arms plain-string typing, honoured only where the element's one
// child is that text. Portable Text is armed by span path, so the intro stays
// unflagged: a whole paragraph is not one string.
test("heroBlock flags its heading and badge, and nothing else, for inline edits", () => {
  const html = renderToStaticMarkup(
    <HeroBlock
      badge="New"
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

test("heroBlock renders the title and button content", () => {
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

test("heroBlock renders without image when not provided", () => {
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
  // Anchored on the banner box's id, not its classes — it pins only from `lg`
  // up, so matching a bare `sticky` misses it.
  expect(html).toMatch(/<div[^>]*data-sanity="drag-me"[^>]*id="hero"/u);
});

const READY_MUX = {
  playbackId: "abc123",
  status: "ready",
  policy: "public",
  aspectRatio: "16:9",
};

test("heroBlock falls back to the Mux still when no picture is set", () => {
  const html = renderToStaticMarkup(
    <HeroBlock isFirst title="H" video={{ light: { mux: READY_MUX } }} />,
  );

  expect(html).toContain("https://image.mux.com/abc123/thumbnail.webp");
});

test("heroBlock renders one still per theme only when they differ", () => {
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
