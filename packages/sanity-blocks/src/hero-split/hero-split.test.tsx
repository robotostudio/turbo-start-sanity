import { HeroSplit } from "@workspace/sanity-blocks/hero-split/index";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";

const IMAGE_ID = "image-abc123-1600x1200-jpg";

test("the HeroSplit renders the heading, subtitle and image", () => {
  const html = renderToStaticMarkup(
    <HeroSplit
      image={{ id: IMAGE_ID, alt: "A desk" }}
      isFirst
      subtitle="Change pages without a deploy."
      title="Build pages faster"
    />,
  );

  expect(html).toMatch(/<h1[^>]*>Build pages faster<\/h1>/u);
  expect(html).toMatch(/Change pages without a deploy\./u);
  expect(html).toMatch(/alt="A desk"/u);
});

test("the HeroSplit renders its buttons as links", () => {
  const html = renderToStaticMarkup(
    <HeroSplit
      buttons={[
        { _key: "b1", href: "/start", text: "Get started" },
        {
          _key: "b2",
          href: "/docs",
          text: "Read the docs",
          variant: "outline",
        },
      ]}
      title="Build pages faster"
    />,
  );

  expect(html).toMatch(/href="\/start"[^>]*>Get started/u);
  expect(html).toMatch(/href="\/docs"[^>]*>Read the docs/u);
});

test("the HeroSplit uses an h2 when it is not the first block", () => {
  const html = renderToStaticMarkup(<HeroSplit title="Build pages faster" />);

  expect(html).toMatch(/<h2[^>]*>Build pages faster<\/h2>/u);
  expect(html).not.toMatch(/<h1/u);
});

test("the HeroSplit drops the image column for a malformed asset id", () => {
  const html = renderToStaticMarkup(
    <HeroSplit image={{ id: "not-an-asset" }} title="Build pages faster" />,
  );

  expect(html).not.toMatch(/aspect-video/u);
});

test("the HeroSplit keeps the copy when no image is set", () => {
  const html = renderToStaticMarkup(<HeroSplit title="Build pages faster" />);

  expect(html).toMatch(/Build pages faster/u);
  expect(html).not.toMatch(/<img/u);
});
