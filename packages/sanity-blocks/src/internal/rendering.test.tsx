import { IconBadge } from "@workspace/sanity-blocks/internal/icon-badge";
import {
  getHref,
  portableTextToPlainText,
  renderButtons,
  renderOptionalHeading,
  renderPortableText,
} from "@workspace/sanity-blocks/internal/rendering";
import { TriangleAlert } from "lucide-react";
import { DynamicIcon } from "lucide-react/dynamic";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";

test("getHref turns an internal slug into one root-relative path", () => {
  expect(
    getHref({
      type: "internal",
      internal: {
        slug: {
          current: "/shared-blocks",
        },
      },
    }),
  ).toBe("/shared-blocks");
  expect(
    getHref({
      type: "internal",
      internal: {
        slug: {
          current: "shared-blocks",
        },
      },
    }),
  ).toBe("/shared-blocks");
  expect(
    getHref({
      type: "internal",
      internal: {
        slug: {
          current: "///shared-blocks",
        },
      },
    }),
  ).toBe("/shared-blocks");
});

test("getHref returns an external URL, and undefined with no target", () => {
  expect(getHref()).toBeUndefined();
  expect(
    getHref({
      type: "internal",
      internal: {
        slug: {
          current: null,
        },
      },
    }),
  ).toBeUndefined();
  expect(
    getHref({
      type: "external",
      external: "https://example.com",
    }),
  ).toBe("https://example.com");
  expect(
    getHref({
      type: "external",
    }),
  ).toBeUndefined();
});

test("portable text helpers flatten and render images, headings, and empty blocks", () => {
  expect(portableTextToPlainText()).toBe("");
  expect(
    portableTextToPlainText([
      {
        _type: "image",
        caption: "Caption copy",
      },
      {
        _type: "image",
        alt: "Alt copy",
      },
      {
        _type: "image",
      },
      {
        _type: "block",
        children: [
          { _type: "span", text: "Hello " },
          { _type: "span", text: "world" },
        ],
      },
      {
        _type: "block",
        children: [{ _type: "span" }],
      },
      {
        _type: "block",
        children: null,
      },
    ]),
  ).toBe("Caption copy Alt copy Hello world");

  const html = renderToStaticMarkup(
    renderPortableText([
      {
        _type: "image",
        alt: "Inline image alt",
      },
      {
        _type: "image",
      },
      {
        _type: "block",
        style: "h2",
        children: [{ _type: "span", text: "Heading copy" }],
      },
      {
        _type: "block",
        children: [{ _type: "span", text: "Body copy" }],
      },
      {
        _type: "block",
        children: [{ _type: "span", text: "   " }],
      },
      {
        _type: "block",
        children: [{ _type: "span" }],
      },
      {
        _type: "block",
        children: null,
      },
    ]),
  );

  expect(html).toBe(
    "<p>Inline image alt</p><h2>Heading copy</h2><p>Body copy</p>",
  );
});

test("renderButtons handles empty, linked, and fallback button states", () => {
  expect(renderToStaticMarkup(renderButtons())).toBe("");

  const html = renderToStaticMarkup(
    renderButtons([
      {
        text: "Read more",
        url: {
          type: "internal",
          internal: {
            slug: {
              current: "/features",
            },
          },
          openInNewTab: true,
        },
      },
      {
        url: {
          type: "external",
          external: "https://example.com/docs",
        },
      },
      {},
    ]),
  );

  const missing = [
    'href="/features"',
    'target="_blank"',
    'rel="noopener noreferrer"',
    'href="https://example.com/docs"',
    ">https://example.com/docs<",
  ].filter((part) => !html.includes(part));

  expect(missing).toStrictEqual([]);
  expect(html).not.toContain("<span></span>");
});

test("renderOptionalHeading and IconBadge cover fallback output", () => {
  expect(renderToStaticMarkup(renderOptionalHeading(undefined, "p"))).toBe("");

  const html = renderToStaticMarkup(
    <>
      {renderOptionalHeading("Section title", "h2")}
      {renderOptionalHeading("Question title", "h3")}
      {renderOptionalHeading("Eyebrow copy", "p")}
      <IconBadge />
      <IconBadge name="boxes" />
      <TriangleAlert size={24} />
    </>,
  );

  const missing = [
    "<h2>Section title</h2>",
    "<h3>Question title</h3>",
    "<p>Eyebrow copy</p>",
    'data-icon="triangle-alert"',
    'data-size="16"',
    'data-size="24"',
    "<span>boxes</span>",
  ].filter((part) => !html.includes(part));

  expect(missing).toStrictEqual([]);
});

test("icon mocks forward extra props", () => {
  const html = renderToStaticMarkup(
    <>
      <TriangleAlert
        aria-hidden="true"
        className="icon-stub"
        data-track="one"
      />
      <DynamicIcon
        aria-label="dynamic icon"
        className="dynamic-icon"
        data-track="two"
        name="boxes"
        size={20}
      />
    </>,
  );

  const missing = [
    'aria-hidden="true"',
    'class="icon-stub"',
    'data-track="one"',
    'aria-label="dynamic icon"',
    'class="dynamic-icon"',
    'data-track="two"',
  ].filter((part) => !html.includes(part));

  expect(missing).toStrictEqual([]);
});
