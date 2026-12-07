/**
 * Serializes `richText` portable-text arrays to Markdown. Pure (no React), so
 * blocks degrade to semantic Markdown instead of leaking JSX like
 * `<FAQComponent/>` when content is requested as Markdown. Delegates to the
 * official `@portabletext/markdown` library with custom renderers for the
 * Sanity-specific shapes; each is explained at its definition below.
 */

import { portableTextToMarkdown as officialPortableTextToMarkdown } from "@portabletext/markdown";

import { isSafeHref } from "./safe-href";

export interface PortableTextSpan {
  _type?: string;
  _key?: string | null;
  text?: string | null;
  marks?: string[] | null;
}

export interface PortableTextMarkDef {
  _key?: string | null;
  _type?: string | null;
  href?: string | null;
}

export interface PortableTextNode {
  _type?: string;
  _key?: string | null;
  style?: string | null;
  listItem?: string | null;
  level?: number | null;
  children?: PortableTextSpan[] | null;
  markDefs?: PortableTextMarkDef[] | null;
  // Inline image fields (projected by the shared image GROQ fragment).
  id?: string | null;
  alt?: string | null;
  caption?: string | null;
  // Code block fields.
  code?: string | null;
  language?: string | null;
  filename?: string | null;
  // Table fields.
  headerRows?: number | null;
  rows?: PortableTextTableRow[] | null;
}

export interface PortableTextTableRow {
  cells?: { value?: PortableTextNode[] | null }[] | null;
}

export interface MarkdownImage {
  id?: string | null;
  alt?: string | null;
  caption?: string | null;
}

export interface MarkdownOptions {
  /**
   * Resolves a Sanity image to a public URL. When omitted, images degrade to
   * their alt/caption text rather than emitting broken `![]()` markup.
   */
  resolveImageUrl?: (image: MarkdownImage) => string | null | undefined;
  /**
   * Site origin (e.g. `https://example.com`) used to make root-relative internal
   * links absolute, so `.md` output is self-contained. Omitted → links stay relative.
   */
  baseUrl?: string;
}

export type PortableTextValue = PortableTextNode[] | null | undefined;

// Prefix a root-relative path (`/about`) with `baseUrl`. Absolute, `//`, `#`,
// and scheme links (`mailto:`) pass through; no-op without `baseUrl`.
export function absolutizeUrl(
  href: string | null | undefined,
  baseUrl: string | null | undefined
): string {
  const url = (href ?? "").trim();
  if (!(url && baseUrl) || !url.startsWith("/") || url.startsWith("//")) {
    return url;
  }
  // Strip trailing slashes (loop, not a ReDoS-prone regex).
  let base = baseUrl;
  while (base.endsWith("/")) {
    base = base.slice(0, -1);
  }
  return `${base}${url}`;
}

// Format a URL for a Markdown link/image target. Spaces or parens would close
// the `(...)` early, so wrap those in CommonMark's angle-bracket form. A URL the
// site would not link (`isSafeHref`: http(s), mailto, tel or relative only)
// returns an empty target.
export function formatUrl(href: string | null | undefined): string {
  // Strip ASCII control chars, DEL included (browsers ignore them), so
  // `java\nscript:` can't slip past the scheme check and a bare target can't
  // end early at one.
  // biome-ignore lint/suspicious/noControlCharactersInRegex: intentional — stripping them is the fix
  const url = (href ?? "").replace(/[\u0000-\u001F\u007F]/g, "").trim();
  if (!(url && isSafeHref(url))) {
    return "";
  }
  // Inside a link destination (CommonMark 6.3) only control chars and line
  // endings (stripped above), `<`, `>` and `\` are special: `<...>` ends at the first `>`, and a
  // `\` escapes whatever follows, the closing `>` or `)` included. Escape `\`
  // (read back as one backslash) and percent-encode `<` and `>`, so nothing in
  // the URL can end the target early and let the rest parse as fresh Markdown.
  const target = url
    .replaceAll("\\", "\\\\")
    .replaceAll("<", "%3C")
    .replaceAll(">", "%3E");
  return /[\s()]/.test(target) ? `<${target}>` : target;
}

// Escape inline Markdown metacharacters so literal author text (e.g.
// `user_name_field`) isn't reinterpreted as italics/bold/links.
// Used by block-level serializers for plain-string fields (title, eyebrow, etc.).
export function escapeMarkdown(text: string): string {
  return text.replace(/([\\`*_[\]<>~|#])/g, String.raw`\$1`);
}

type AnyBlock = { _type: string; [key: string]: unknown };

// Fenced code block: open with a backtick run at least one longer than the
// longest run inside the code (min 3, CommonMark §4.5) so embedded fences
// don't close the block early. The language, if any, is the info string.
function fenceCodeBlock(code: string, language?: string | null): string {
  const longestRun = (code.match(/`+/g) ?? []).reduce(
    (max, run) => Math.max(max, run.length),
    0
  );
  const fence = "`".repeat(Math.max(3, longestRun + 1));
  // Strip backticks and newlines so the info string can't break out of or
  // prematurely close the fence.
  const info = (language ?? "").replace(/[\n\r`]/g, "").trim();
  // Trim trailing newlines with a linear scan; a `/\n+$/` regex backtracks.
  let end = code.length;
  while (end > 0 && code.codePointAt(end - 1) === 10) {
    end--;
  }
  const body = code.slice(0, end);
  return `${fence}${info}\n${body}\n${fence}`;
}

// GFM pipe-table cells are single-line, so a literal `|` would split the
// column and an embedded newline would break the row entirely.
function escapeTableCell(text: string): string {
  return text.replaceAll("|", String.raw`\|`).replace(/\n+/g, "<br>");
}

function renderTableRow(cells: string[]): string {
  return `| ${cells.join(" | ")} |`;
}

// GFM requires a header row followed by a `---` separator row; the schema's
// `headerRows` is a Studio display concern with no Markdown equivalent, so
// the first row is always treated as the header here regardless of its value.
function renderTable(node: PortableTextNode, options: MarkdownOptions): string {
  const rows = node.rows ?? [];
  if (rows.length === 0) {
    return "";
  }

  const rowsMarkdown = rows.map((row) =>
    (row.cells ?? []).map((cell) =>
      escapeTableCell(portableTextToMarkdown(cell.value, options))
    )
  );
  const columnCount = Math.max(0, ...rowsMarkdown.map((cells) => cells.length));
  if (columnCount === 0) {
    return "";
  }
  const pad = (cells: string[]) =>
    Array.from({ length: columnCount }, (_, index) => cells.at(index) ?? "");

  const [headerCells = [], ...bodyCells] = rowsMarkdown;
  return [
    renderTableRow(pad(headerCells)),
    renderTableRow(Array.from({ length: columnCount }, () => "---")),
    ...bodyCells.map((cells) => renderTableRow(pad(cells))),
  ].join("\n");
}

export function imageToMarkdown(
  image: MarkdownImage | null | undefined,
  options: MarkdownOptions
): string {
  const alt = (image?.alt ?? "").trim();
  const caption = (image?.caption ?? "").trim();
  const url = image?.id ? options.resolveImageUrl?.(image) : undefined;
  // An image when a URL resolves; else its caption or alt, never broken markup.
  if (url) {
    const img = `![${escapeMarkdown(alt)}](${formatUrl(url)})`;
    return caption && caption !== alt
      ? `${img}\n\n_${escapeMarkdown(caption)}_`
      : img;
  }
  return escapeMarkdown(caption || alt);
}

/**
 * Four fixes to the input the library can't make itself:
 * - `customLink` (this schema's link) becomes the standard `link` mark, the
 *   only one whose label the library escapes (`[`, `]`, `\`), so a label can't
 *   end early and let the target's text parse as a link of its own.
 * - `\r\n` and a bare `\r` become `\n`: CommonMark ends a line at `\r` too,
 *   but the library only escapes line starts after `\n`, so text after a bare
 *   `\r` could open a heading or a reference definition.
 * - A span with two link marks keeps the first: nested Markdown links break.
 * - A `\` at the end of span text gets an invisible U+200C after it, so it
 *   can't escape markup a renderer writes next, such as a link's `[`.
 */
function prepareBlocks(blocks: unknown[]): AnyBlock[] {
  return (blocks as AnyBlock[]).map((block) => {
    if (block._type !== "block") {
      return block;
    }
    const { children, markDefs } = block as {
      children?: { text?: unknown; marks?: string[] | null }[];
      markDefs?: { _key?: string; _type?: string }[] | null;
    };
    const linkKeys = new Set(
      (markDefs ?? []).flatMap((def) =>
        def._type === "customLink" && def._key ? [def._key] : []
      )
    );
    return {
      ...block,
      children: children?.map((child) => {
        if (typeof child.text !== "string") {
          return child;
        }
        let text = child.text.replace(/\r\n?/g, "\n");
        // The library escapes a `\` only when it sees punctuation next in the
        // span text, never the markup a renderer writes after it (a link's
        // `[`, a closing `**`), so a trailing `\` could escape that. An
        // invisible U+200C after it makes CommonMark read the `\` as literal,
        // and unlike a space it doesn't stop bold or italic from closing.
        // Link labels are escaped by the library, and code spans are raw.
        if (
          text.endsWith("\\") &&
          !child.marks?.some((mark) => linkKeys.has(mark) || mark === "code")
        ) {
          text = `${text}\u200C`;
        }
        // Markdown links can't nest, so a span keeps only its first link.
        const firstLink = child.marks?.find((mark) => linkKeys.has(mark));
        const marks = child.marks?.filter(
          (mark) => mark === firstLink || !linkKeys.has(mark)
        );
        return { ...child, text, marks };
      }),
      markDefs: markDefs?.map((def) =>
        def._type === "customLink" ? { ...def, _type: "link" } : def
      ),
    };
  });
}

/**
 * Converts a portable-text array to a Markdown string.
 *
 * Consecutive list items are kept together (single newline); everything else
 * is separated by a blank line (handled by the official library's block-spacing
 * renderer). Trailing blank lines from empty blocks are trimmed.
 */
export function portableTextToMarkdown(
  blocks: PortableTextValue,
  options: MarkdownOptions = {}
): string {
  if (!Array.isArray(blocks)) {
    return "";
  }

  return officialPortableTextToMarkdown(prepareBlocks(blocks), {
    marks: {
      // `customLink`, renamed by `prepareBlocks`, so the library escapes the label.
      link: ({ value, children }) => {
        const href = value?.href as string | null | undefined;
        if (!href || href === "#") {
          return children;
        }
        return `[${children}](${formatUrl(absolutizeUrl(href, options.baseUrl))})`;
      },
      // Underline has no Markdown equivalent — emit plain text, not `<u>`.
      underline: ({ children }) => children,
    },
    types: {
      code: ({ value }) => {
        const node = value as PortableTextNode;
        const code = node.code ?? "";
        if (!code.trim()) {
          return "";
        }
        return fenceCodeBlock(code, node.language);
      },
      table: ({ value }) => renderTable(value as PortableTextNode, options),
      // Sanity images carry `{id, alt, caption}`, not `{src, alt, title}`.
      // Resolve the CDN URL via the caller-supplied resolver when available.
      image: ({ value, isInline }) =>
        isInline ? "" : imageToMarkdown(value as MarkdownImage, options),
    },
    // Suppress unknown block types; the default emits a JSON code block.
    unknownType: () => "",
  }).trim();
}
