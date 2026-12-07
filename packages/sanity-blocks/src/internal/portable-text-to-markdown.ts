/**
 * Serializes `richText` portable-text arrays to Markdown. Pure (no React), so
 * blocks degrade to semantic Markdown instead of leaking JSX like
 * `<FAQComponent/>` when content is requested as Markdown. Delegates to the
 * official `@portabletext/markdown` library with custom renderers for the
 * Sanity-specific shapes; each is explained at its definition below.
 */

import { portableTextToMarkdown as officialPortableTextToMarkdown } from "@portabletext/markdown";
import type {
  PortableTextMarkRendererOptions,
  PortableTextTypeRendererOptions,
} from "@portabletext/markdown";

import { prepareBlocks } from "./prepare-portable-text";
import type { TypedNode } from "./prepare-portable-text";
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
  baseUrl: string | null | undefined,
): string {
  const url = (href || "").trim();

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
  // oxlint-disable-next-line eslint/no-control-regex -- matching control chars is the point: stripping them is the fix.
  const url = (href || "").replaceAll(/[\u0000-\u001F\u007F]/gu, "").trim();

  if (!(url && isSafeHref(url))) {
    return "";
  }

  // Inside a link destination (CommonMark 6.3) only control chars and line
  // endings (stripped above), `<`, `>` and `\` are special: `<...>` ends at the first `>`, and a
  // `\` escapes whatever follows, the closing `>` or `)` included. Escape `\`
  // (read back as one backslash) and percent-encode `<` and `>`, so nothing in
  // the URL can end the target early and let the rest parse as fresh Markdown.
  const target = url
    .replaceAll("\\", String.raw`\\`)
    .replaceAll("<", "%3C")
    .replaceAll(">", "%3E");

  return /[\s()]/u.test(target) ? `<${target}>` : target;
}

// Escape inline Markdown metacharacters so literal author text (e.g.
// `user_name_field`) isn't reinterpreted as italics/bold/links.
// Used by block-level serializers for plain-string fields (title, eyebrow, etc.).
export function escapeMarkdown(text: string): string {
  return text.replaceAll(/([\\`*_[\]<>~|#])/gu, String.raw`\$1`);
}

type NodeRendererOptions = PortableTextTypeRendererOptions<TypedNode>;

/** The `customLink` mark def as `markDefsFragment` projects it, renamed by `prepareBlocks`. */
interface LinkMarkDef {
  _type: "link";
  href?: string | null;
}

// Fenced code block: open with a backtick run at least one longer than the
// longest run inside the code (min 3, CommonMark §4.5) so embedded fences
// don't close the block early. The language, if any, is the info string.
function fenceCodeBlock(code: string, language?: string | null): string {
  let longestRun = 0;

  for (const run of code.match(/`+/gu) ?? []) {
    longestRun = Math.max(longestRun, run.length);
  }

  const fence = "`".repeat(Math.max(3, longestRun + 1));
  // Strip backticks and newlines so the info string can't break out of or
  // prematurely close the fence.
  const info = (language || "").replaceAll(/[\n\r`]/gu, "").trim();
  // Trim trailing newlines with a linear scan; a `/\n+$/` regex backtracks.
  let end = code.length;

  while (end > 0 && code.codePointAt(end - 1) === 10) {
    end -= 1;
  }

  const body = code.slice(0, end);

  return `${fence}${info}\n${body}\n${fence}`;
}

// GFM pipe-table cells are single-line, so a literal `|` would split the
// column and an embedded newline would break the row entirely.
function escapeTableCell(text: string): string {
  return text.replaceAll("|", String.raw`\|`).replaceAll(/\n+/gu, "<br>");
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
      escapeTableCell(portableTextToMarkdown(cell.value, options)),
    ),
  );

  const columnCount = Math.max(0, ...rowsMarkdown.map((cells) => cells.length));

  if (columnCount === 0) {
    return "";
  }

  const pad = (cells: string[]) =>
    Array.from({ length: columnCount }, (_, index) => cells.at(index) || "");

  const [headerCells = [], ...bodyCells] = rowsMarkdown;

  return [
    renderTableRow(pad(headerCells)),
    renderTableRow(Array.from({ length: columnCount }, () => "---")),
    ...bodyCells.map((cells) => renderTableRow(pad(cells))),
  ].join("\n");
}

export function imageToMarkdown(
  image: MarkdownImage | null | undefined,
  options: MarkdownOptions,
): string {
  const alt = (image?.alt || "").trim();
  const caption = (image?.caption || "").trim();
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
 * Converts a portable-text array to a Markdown string.
 *
 * Consecutive list items are kept together (single newline); everything else
 * is separated by a blank line (handled by the official library's block-spacing
 * renderer). Trailing blank lines from empty blocks are trimmed.
 */
export function portableTextToMarkdown(
  blocks: PortableTextValue,
  options: MarkdownOptions = {},
): string {
  if (!Array.isArray(blocks)) {
    return "";
  }

  return officialPortableTextToMarkdown(prepareBlocks(blocks), {
    marks: {
      // `customLink`, renamed by `prepareBlocks`, so the library escapes the label.
      link: ({
        value,
        children,
      }: PortableTextMarkRendererOptions<LinkMarkDef>) => {
        const href = value?.href;

        if (!href || href === "#") {
          return children;
        }

        return `[${children}](${formatUrl(absolutizeUrl(href, options.baseUrl))})`;
      },
      // Underline has no Markdown equivalent — emit plain text, not `<u>`.
      underline: ({ children }) => children,
    },
    types: {
      code: ({ value: node }: NodeRendererOptions) => {
        const code = node.code || "";

        if (!code.trim()) {
          return "";
        }

        return fenceCodeBlock(code, node.language);
      },
      table: ({ value }: NodeRendererOptions) => renderTable(value, options),
      // Sanity images carry `{id, alt, caption}`, not `{src, alt, title}`.
      // Resolve the CDN URL via the caller-supplied resolver when available.
      image: ({ value, isInline }: NodeRendererOptions) =>
        isInline ? "" : imageToMarkdown(value, options),
    },
    // Suppress unknown block types; the default emits a JSON code block.
    unknownType: () => "",
  }).trim();
}
