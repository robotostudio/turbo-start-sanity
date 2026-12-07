import { TableBlock } from "@workspace/sanity-blocks/internal/table-block";
import { RichTextBlock } from "@workspace/sanity-blocks/rich-text-block/index";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";

test("the RichTextBlock renders headings and body text", () => {
  const html = renderToStaticMarkup(
    <RichTextBlock
      title="Editorial body"
      richText={[
        {
          _type: "block",
          _key: "block-1",
          children: [{ _type: "span", text: "Structured text content." }],
        },
      ]}
    />,
  );

  expect(html).toMatch(/Editorial body/u);
  expect(html).toMatch(/Structured text content/u);
});

test("richTextBlock lets long links, inline code and text wrap", () => {
  const url = `https://example.com/${"a".repeat(100)}`;

  const html = renderToStaticMarkup(
    <RichTextBlock
      richText={[
        {
          _type: "block",
          _key: "block-1",
          markDefs: [{ _type: "customLink", _key: "link-1", href: url }],
          children: [
            { _type: "span", _key: "s1", marks: ["link-1"], text: url },
            {
              _type: "span",
              _key: "s2",
              marks: ["code"],
              text: "x".repeat(80),
            },
          ],
        },
      ]}
    />,
  );

  // `anywhere`, not `break-word`: only `anywhere` lowers min-content width,
  // so a long word inside a grid item with `min-width: auto` still breaks.
  expect(html).toMatch(/class="prose [^"]*\bwrap-anywhere\b/u);
  expect(html).not.toMatch(/break-words/u);
  expect(html).not.toMatch(/<code [^>]*whitespace-nowrap/u);
});

test("tableBlock keeps words whole in cells so a wide table scrolls", () => {
  const html = renderToStaticMarkup(
    <TableBlock
      cellComponents={{}}
      rows={[
        {
          _key: "r1",
          cells: [
            {
              _key: "c1",
              value: [
                {
                  _type: "block",
                  _key: "b1",
                  children: [
                    {
                      _type: "span",
                      _key: "s1",
                      marks: ["code"],
                      text: "useEffect",
                    },
                  ],
                },
              ],
            },
          ],
        },
      ]}
    />,
  );

  expect(html).toMatch(/<table [^>]*class="[^"]*\bwrap-normal\b/u);
});
