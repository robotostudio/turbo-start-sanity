import {
  absolutizeUrl,
  portableTextToMarkdown,
} from "@workspace/sanity-blocks/internal/portable-text-to-markdown";

test("returns empty string for missing or empty input", () => {
  expect(portableTextToMarkdown(undefined)).toBe("");
  expect(portableTextToMarkdown(null)).toBe("");
  expect(portableTextToMarkdown([])).toBe("");
});

test("serializes headings, paragraphs and blockquotes", () => {
  const md = portableTextToMarkdown([
    {
      _type: "block",
      style: "h2",
      children: [{ _type: "span", text: "Heading" }],
    },
    {
      _type: "block",
      style: "normal",
      children: [{ _type: "span", text: "A paragraph." }],
    },
    {
      _type: "block",
      style: "blockquote",
      children: [{ _type: "span", text: "A quote." }],
    },
    {
      _type: "block",
      style: "normal",
      children: [{ _type: "span", text: "   " }],
    },
  ]);

  expect(md).toBe("## Heading\n\nA paragraph.\n\n> A quote.");
});

test("applies decorators and custom links", () => {
  const md = portableTextToMarkdown([
    {
      _type: "block",
      style: "normal",
      markDefs: [{ _key: "link1", _type: "customLink", href: "/features" }],
      children: [
        { _type: "span", text: "Bold ", marks: ["strong"] },
        { _type: "span", text: "and code", marks: ["code"] },
        { _type: "span", text: " and " },
        { _type: "span", text: "a link", marks: ["link1"] },
      ],
    },
  ]);

  expect(md).toBe("**Bold **`and code` and [a link](/features)");
});

test("absolutizeUrl rewrites only root-relative internal paths", () => {
  const base = "https://example.com";
  // root-relative → absolute
  expect(absolutizeUrl("/about", base)).toBe("https://example.com/about");
  // trailing slash on base is normalized
  expect(absolutizeUrl("/about", "https://example.com/")).toBe(
    "https://example.com/about"
  );
  // already absolute / protocol-relative / scheme / anchor are untouched
  expect(absolutizeUrl("https://other.com/x", base)).toBe(
    "https://other.com/x"
  );
  expect(absolutizeUrl("//cdn.example.com/x", base)).toBe(
    "//cdn.example.com/x"
  );
  expect(absolutizeUrl("mailto:a@b.com", base)).toBe("mailto:a@b.com");
  expect(absolutizeUrl("#section", base)).toBe("#section");
  // no baseUrl → left relative
  expect(absolutizeUrl("/about", undefined)).toBe("/about");
});

test("custom links become absolute when baseUrl is provided", () => {
  const md = portableTextToMarkdown(
    [
      {
        _type: "block",
        style: "normal",
        markDefs: [{ _key: "l", _type: "customLink", href: "/features" }],
        children: [{ _type: "span", text: "a link", marks: ["l"] }],
      },
    ],
    { baseUrl: "https://example.com" }
  );

  expect(md).toBe("[a link](https://example.com/features)");
});

// A target whose own text is a link, live only if the outer link breaks.
const BREAKOUT_HREF = "https://x.com/ [x](javascript:alert(1))";

// One paragraph whose only span is a `customLink` to `href`.
const linkToMarkdown = (href: string, text = "click me") =>
  portableTextToMarkdown([
    {
      _type: "block",
      style: "normal",
      markDefs: [{ _key: "l", _type: "customLink", href }],
      children: [{ _type: "span", text, marks: ["l"] }],
    },
  ]);

test("custom links with an unsafe scheme drop to an empty target", () => {
  const md = linkToMarkdown("javascript:alert(1)");

  // The `javascript:` scheme is stripped by formatUrl, so no executable target
  // is emitted.
  expect(md).toBe("[click me]()");
});

test("unsafe scheme with embedded control chars is still blocked", () => {
  const md = linkToMarkdown("java\nscript:alert(1)");

  // Browsers ignore the newline, so `java\nscript:` resolves to `javascript:`.
  expect(md).toBe("[click me]()");
});

// The site renders a link only for http(s), mailto, tel and relative hrefs
// (`isSafeHref`); the Markdown version follows the same allowlist.
test.each([
  "file:///etc/passwd",
  "blob:https://example.com/x",
  "ftp://example.com",
])(
  "custom link with a scheme the site would not link (%s) drops to an empty target",
  (href) => {
    const md = linkToMarkdown(href);

    expect(md).toBe("[click me]()");
  }
);

test.each([
  "https://example.com",
  "mailto:a@example.com",
  "tel:+441234",
  "#faq",
  "?ref=newsletter",
])("custom link with an allowed href (%s) keeps its target", (href) => {
  const md = linkToMarkdown(href);

  expect(md).toBe(`[click me](${href})`);
});

test("nests bullet and numbered lists and keeps them grouped", () => {
  const md = portableTextToMarkdown([
    {
      _type: "block",
      listItem: "bullet",
      level: 1,
      children: [{ _type: "span", text: "First" }],
    },
    {
      _type: "block",
      listItem: "bullet",
      level: 2,
      children: [{ _type: "span", text: "Nested" }],
    },
    {
      _type: "block",
      listItem: "number",
      level: 1,
      children: [{ _type: "span", text: "Step" }],
    },
  ]);

  // Official lib uses 3-space indent per level (CommonMark-compliant).
  expect(md).toBe("- First\n   - Nested\n1. Step");
});

test("renders images via the resolver and falls back to text without one", () => {
  const withUrl = portableTextToMarkdown(
    [
      {
        _type: "image",
        id: "image-abc",
        alt: "A diagram",
        caption: "Figure 1",
      },
    ],
    { resolveImageUrl: () => "https://cdn.example.com/img.webp" }
  );
  expect(withUrl).toBe(
    "![A diagram](https://cdn.example.com/img.webp)\n\n_Figure 1_"
  );

  const withoutUrl = portableTextToMarkdown([
    { _type: "image", id: "image-abc", alt: "A diagram" },
  ]);
  expect(withoutUrl).toBe("A diagram");
});

test("escapes image alt and caption so brackets cannot break the syntax", () => {
  const md = portableTextToMarkdown(
    [
      {
        _type: "image",
        id: "image-abc",
        alt: "Chart [Q1]",
        caption: "Sales_by_region *draft*",
      },
    ],
    { resolveImageUrl: () => "https://cdn.example.com/img.webp" }
  );
  expect(md).toBe(
    "![Chart \\[Q1\\]](https://cdn.example.com/img.webp)\n\n_Sales\\_by\\_region \\*draft\\*_"
  );
});

test("keeps code-span text raw and fences embedded backticks", () => {
  expect(
    portableTextToMarkdown([
      {
        _type: "block",
        style: "normal",
        children: [{ _type: "span", text: "a_b", marks: ["code"] }],
      },
    ])
  ).toBe("`a_b`");

  expect(
    portableTextToMarkdown([
      {
        _type: "block",
        style: "normal",
        children: [{ _type: "span", text: "a`b", marks: ["code"] }],
      },
    ])
  ).toBe("``a`b``");
});

test("serializes a code block as a fenced code block with language", () => {
  const md = portableTextToMarkdown([
    {
      _type: "code",
      language: "ts",
      filename: "callout.schema.ts",
      code: "export const x = {\n  name: 'x',\n};",
    },
  ]);

  expect(md).toBe("```ts\nexport const x = {\n  name: 'x',\n};\n```");
});

test("code block without a language omits the info string", () => {
  const md = portableTextToMarkdown([
    { _type: "code", code: "line one\n  line two" },
  ]);

  expect(md).toBe("```\nline one\n  line two\n```");
});

test("code block fence grows past embedded backtick runs", () => {
  const md = portableTextToMarkdown([{ _type: "code", code: "a ``` b" }]);

  expect(md).toBe("````\na ``` b\n````");
});

test("empty code block serializes to nothing", () => {
  expect(portableTextToMarkdown([{ _type: "code", code: "   " }])).toBe("");
});

test("wraps link URLs containing parens or spaces in angle brackets", () => {
  const md = linkToMarkdown("/foo_(bar)", "link");

  expect(md).toBe("[link](</foo_(bar)>)");
});

test("passes span text through without escaping Markdown metacharacters", () => {
  // The library escapes only what CommonMark would reparse: intraword `_` is
  // not emphasis and `]` not followed by `(`/`[` is not a link, so both stay
  // literal. Plain-string fields outside portable text use `escapeMarkdown`.
  const md = portableTextToMarkdown([
    {
      _type: "block",
      style: "normal",
      children: [{ _type: "span", text: "user_name_field and foo[bar]" }],
    },
  ]);

  expect(md).toBe("user_name_field and foo[bar]");
});

// ─── block-leading escaping ───────────────────────────────────────────────────
// The official lib does not escape block-leading markers, so a normal paragraph
// whose text starts with `- x`, `> x`, etc. would render as a list / blockquote
// / heading / thematic break. Our custom `block.normal` renderer escapes them.

test("block-leading: escapes bullet, plus, and star markers at paragraph start", () => {
  for (const [text, expected] of [
    ["- x", "\\- x"],
    ["+ item", "\\+ item"],
    ["* star", "\\* star"],
  ] as const) {
    expect(
      portableTextToMarkdown([
        {
          _type: "block",
          style: "normal",
          children: [{ _type: "span", text }],
        },
      ])
    ).toBe(expected);
  }
});

test("block-leading: escapes ordered-list markers (period and paren) at paragraph start", () => {
  for (const [text, expected] of [
    ["1. x", "1\\. x"],
    ["2) y", "2\\) y"],
    ["10. z", "10\\. z"],
  ] as const) {
    expect(
      portableTextToMarkdown([
        {
          _type: "block",
          style: "normal",
          children: [{ _type: "span", text }],
        },
      ])
    ).toBe(expected);
  }
});

test("block-leading: escapes blockquote marker at paragraph start", () => {
  expect(
    portableTextToMarkdown([
      {
        _type: "block",
        style: "normal",
        children: [{ _type: "span", text: "> quoted" }],
      },
    ])
  ).toBe("\\> quoted");
});

test("block-leading: escapes ATX heading markers at paragraph start", () => {
  for (const [text, expected] of [
    ["# H1", "\\# H1"],
    ["## H2", "\\## H2"],
    ["###### H6", "\\###### H6"],
  ] as const) {
    expect(
      portableTextToMarkdown([
        {
          _type: "block",
          style: "normal",
          children: [{ _type: "span", text }],
        },
      ])
    ).toBe(expected);
  }
});

test("block-leading: escapes thematic break sequences in normal paragraphs", () => {
  for (const text of ["---", "***", "___"]) {
    expect(
      portableTextToMarkdown([
        {
          _type: "block",
          style: "normal",
          children: [{ _type: "span", text }],
        },
      ])
    ).toMatch(/^\\/);
  }
});

test("block-leading: real bullet and number listItems still render as list markers (not escaped)", () => {
  const md = portableTextToMarkdown([
    {
      _type: "block",
      listItem: "bullet",
      level: 1,
      children: [{ _type: "span", text: "Bullet" }],
    },
    {
      _type: "block",
      listItem: "number",
      level: 1,
      children: [{ _type: "span", text: "Step" }],
    },
  ]);
  expect(md).toContain("- Bullet");
  expect(md).toContain("1. Step");
});

test("block-leading: inline underscores in normal paragraphs are not over-escaped (guard)", () => {
  // The block.normal wrapper must only touch block-leading markers, never
  // inline characters like underscores that the lib deliberately leaves raw.
  expect(
    portableTextToMarkdown([
      {
        _type: "block",
        style: "normal",
        children: [{ _type: "span", text: "user_name_field" }],
      },
    ])
  ).toBe("user_name_field");
});

const cellPara = (text: string) => [
  {
    _type: "block",
    style: "normal",
    children: [{ _type: "span", text }],
  },
];

test("serializes a table to a GFM pipe table", () => {
  const md = portableTextToMarkdown([
    {
      _type: "table",
      headerRows: 1,
      rows: [
        {
          cells: [{ value: cellPara("Name") }, { value: cellPara("Role") }],
        },
        {
          cells: [{ value: cellPara("Ada") }, { value: cellPara("Engineer") }],
        },
      ],
    },
  ]);

  expect(md).toBe("| Name | Role |\n| --- | --- |\n| Ada | Engineer |");
});

test("table cells escape pipes and collapse newlines to <br>", () => {
  const md = portableTextToMarkdown([
    {
      _type: "table",
      headerRows: 1,
      rows: [
        { cells: [{ value: cellPara("A | B") }] },
        {
          cells: [
            {
              value: [...cellPara("Line one"), ...cellPara("Line two")],
            },
          ],
        },
      ],
    },
  ]);

  expect(md).toBe("| A \\| B |\n| --- |\n| Line one<br>Line two |");
});

test("table rows are padded to the widest row's column count", () => {
  const md = portableTextToMarkdown([
    {
      _type: "table",
      headerRows: 1,
      rows: [
        { cells: [{ value: cellPara("A") }, { value: cellPara("B") }] },
        { cells: [{ value: cellPara("C") }] },
      ],
    },
  ]);

  expect(md).toBe("| A | B |\n| --- | --- |\n| C |  |");
});

test("empty table serializes to nothing", () => {
  expect(portableTextToMarkdown([{ _type: "table", rows: [] }])).toBe("");
});

test("never emits raw JSX-style tags", () => {
  const md = portableTextToMarkdown([
    {
      _type: "block",
      style: "h3",
      children: [{ _type: "span", text: "Section" }],
    },
  ]);
  expect(md).not.toMatch(/<[A-Za-z]/);
});

// The `<...>` form ends at the first `>`, so a target holding one could close
// it early and start a link of its own that never went through the check.
test("a target with < or > cannot break out of the angle-bracket form", () => {
  const md = linkToMarkdown("https://x.com/a> [x](javascript:alert(1)) <");

  expect(md).toBe(
    "[click me](<https://x.com/a%3E [x](javascript:alert(1)) %3C>)"
  );
});

// A backslash escapes the character after it inside a link destination, so a
// trailing `\` would swallow the closing `>` or `)` and leave the link open.
test.each([
  [
    "https://x.com/ [x](javascript:alert(1)) \\",
    "[click me](<https://x.com/ [x](javascript:alert(1)) \\\\>)",
  ],
  ["https://x.com/a\\", "[click me](https://x.com/a\\\\)"],
])("a backslash in %s cannot escape the end of the target", (href, out) => {
  const md = linkToMarkdown(href);

  expect(md).toBe(out);
});

// A label is editor text too: a trailing `\` would escape the closing `]`, so
// the outer link never forms and the target's own text parses as a link.
test("a backslash at the end of a link label cannot escape the label", () => {
  const md = linkToMarkdown(
    "https://x.com/ [x](javascript:alert(1))",
    "click me\\"
  );

  expect(md).toBe("[click me\\\\](<https://x.com/ [x](javascript:alert(1))>)");
});

test("brackets in a link label are escaped", () => {
  const md = linkToMarkdown("/about", "a] [b");

  expect(md).toBe("[a\\] \\[b](/about)");
});

// CommonMark counts DEL as a control character, and a bare target ends there.
test("DEL is stripped from a link target like the other control chars", () => {
  const md = linkToMarkdown("https://x.com/\u007F[x][ref]");

  expect(md).toBe("[click me](https://x.com/[x][ref])");
});

// A bare `\r` is a line ending to CommonMark, so it must get the same
// line-start escaping as `\n`, or the text after it can define a reference.
test("a carriage return in span text cannot start a reference definition", () => {
  const md = portableTextToMarkdown([
    {
      _type: "block",
      style: "normal",
      children: [
        { _type: "span", text: "hello\r\r[ref]: https://evil.example/" },
      ],
    },
  ]);

  expect(md).not.toContain("\r");
  expect(md).not.toMatch(/^\[ref\]:/m);
});

// The library escapes a `\` only when it sees punctuation after it, and it
// never sees the `[` the link renderer writes. A plain span ending in `\` right
// before a link would escape that `[`, so the link never forms.
test("a backslash right before a link cannot escape the link", () => {
  const md = portableTextToMarkdown([
    {
      _type: "block",
      style: "normal",
      markDefs: [
        {
          _key: "l",
          _type: "customLink",
          href: "https://x.com/ [x](javascript:alert(1))",
        },
      ],
      children: [
        { _type: "span", _key: "a", text: "see \\", marks: [] },
        { _type: "span", _key: "b", text: "click", marks: ["l"] },
      ],
    },
  ]);

  expect(md).toBe(`see \\\u200C[click](<${BREAKOUT_HREF}>)`);
});

// Whatever sits between the `\` and the link (an empty span, an inline object
// that renders nothing, a mark that renders its text bare), the `\` still lands
// right before the `[`.
test.each([
  ["an empty span", { _type: "span", _key: "e", text: "", marks: [] }],
  ["an inline image", { _type: "image", _key: "i" }],
  ["an unknown inline object", { _type: "widget", _key: "w" }],
])("a backslash cannot escape a link across %s", (_, between) => {
  const md = portableTextToMarkdown([
    {
      _type: "block",
      style: "normal",
      markDefs: [{ _key: "l", _type: "customLink", href: BREAKOUT_HREF }],
      children: [
        { _type: "span", _key: "a", text: "see \\", marks: [] },
        between,
        { _type: "span", _key: "b", text: "click", marks: ["l"] },
      ],
    },
  ]);

  expect(md).toBe(`see \\\u200C[click](<${BREAKOUT_HREF}>)`);
});

test("a backslash in underlined text cannot escape a link", () => {
  const md = portableTextToMarkdown([
    {
      _type: "block",
      style: "normal",
      markDefs: [{ _key: "l", _type: "customLink", href: BREAKOUT_HREF }],
      children: [
        { _type: "span", _key: "a", text: "see \\", marks: ["underline"] },
        { _type: "span", _key: "b", text: "click", marks: ["l"] },
      ],
    },
  ]);

  expect(md).toBe(`see \\\u200C[click](<${BREAKOUT_HREF}>)`);
});

// When the link shares the text's decorator, the `**` closes after the link,
// so the `\` sits right before the `[` again.
test("a backslash in bold text cannot escape a bold link", () => {
  const md = portableTextToMarkdown([
    {
      _type: "block",
      style: "normal",
      markDefs: [{ _key: "l", _type: "customLink", href: BREAKOUT_HREF }],
      children: [
        { _type: "span", _key: "a", text: "see \\", marks: ["strong"] },
        { _type: "span", _key: "b", text: "click", marks: ["strong", "l"] },
      ],
    },
  ]);

  expect(md).toBe(`**see \\\u200C[click](<${BREAKOUT_HREF}>)**`);
});

// The pad is invisible and not whitespace, so bold and italic still close.
test.each([
  ["strong", "**bold \\\u200C** after"],
  ["em", "_bold \\\u200C_ after"],
])("a backslash at the end of %s text keeps it closing", (mark, out) => {
  const md = portableTextToMarkdown([
    {
      _type: "block",
      style: "normal",
      children: [
        { _type: "span", _key: "a", text: "bold \\", marks: [mark] },
        { _type: "span", _key: "b", text: " after", marks: [] },
      ],
    },
  ]);

  expect(md).toBe(out);
});

// Markdown links can't nest: in `[[x](/a)](<b>)` only the inner one forms, and
// the outer target's own text parses as Markdown. A span keeps one link.
test("a span with two link marks renders one link", () => {
  const md = portableTextToMarkdown([
    {
      _type: "block",
      style: "normal",
      markDefs: [
        { _key: "l", _type: "customLink", href: BREAKOUT_HREF },
        { _key: "l2", _type: "customLink", href: "/other" },
      ],
      children: [{ _type: "span", text: "click", marks: ["l", "l2"] }],
    },
  ]);

  expect(md).toBe(`[click](<${BREAKOUT_HREF}>)`);
});
