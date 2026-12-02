import { RichTextBlock } from "@workspace/sanity-blocks/rich-text-block/index";
import { renderToStaticMarkup } from "react-dom/server";

test("RichTextBlock renders headings and body text", () => {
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
    />
  );

  expect(html).toMatch(/Editorial body/);
  expect(html).toMatch(/Structured text content/);
});

test("RichTextBlock lets long links, inline code and text wrap", () => {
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
    />
  );

  expect(html).toMatch(/class="prose [^"]*break-words/);
  expect(html).toMatch(/<a [^>]*class="[^"]*\[overflow-wrap:anywhere\]/);
  expect(html).toMatch(/<code [^>]*class="[^"]*\[overflow-wrap:anywhere\]/);
  expect(html).not.toMatch(/<code [^>]*whitespace-nowrap/);
});

test("RichTextBlock keeps words whole in table cells so the table scrolls", () => {
  const html = renderToStaticMarkup(
    <RichTextBlock
      richText={[
        {
          _type: "table",
          _key: "table-1",
          rows: [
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
          ],
        },
      ]}
    />
  );

  expect(html).toMatch(
    /<table [^>]*class="[^"]*\[&amp;_code\]:\[overflow-wrap:normal\]/
  );
});
