import { Logger } from "@workspace/logger";
import { cn } from "@workspace/tailwind-config/utils";
import { PortableText } from "next-sanity";
import type {
  PortableTextBlock,
  PortableTextBlockComponent,
  PortableTextMarkComponentProps,
  PortableTextReactComponents,
  PortableTextTypeComponentProps,
} from "next-sanity";
import Link from "next/link";
import type { JSX } from "react";

import { CodeBlock } from "./code-block";
import type { CodeBlockValue } from "./code-block";
import { getHeadingSlugs, headingSlug } from "./heading-slug";
import type { HeadingSlugs } from "./heading-slug";
import { sanitizeHref } from "./safe-href";
import { SanityImage } from "./sanity-image";
import type { SanityImageData } from "./sanity-image";
import { TableBlock } from "./table-block";
import type { TableBlockValue } from "./table-block";

const logger = new Logger("RichText");

/** The `customLink` mark def as `markDefsFragment` projects it. */
interface CustomLinkMark {
  _type: "customLink";
  href?: string | null;
  openInNewTab?: boolean | null;
}

/** The rich text's image member as `richTextFragment` projects it. */
interface RichTextImage extends SanityImageData {
  _type: "image";
  caption?: string | null;
}

/**
 * Heading renderers that stamp each heading with its slug from `slugs`, the
 * document-wide map the table of contents also reads, so a repeated heading's
 * id matches its TOC link.
 */
function headingBlocks(
  slugs: HeadingSlugs,
): Partial<PortableTextReactComponents>["block"] {
  return { ...largeHeadingBlocks(slugs), ...smallHeadingBlocks(slugs) };
}

/** The H1–H3 renderers of `headingBlocks`. */
function largeHeadingBlocks(slugs: HeadingSlugs) {
  return {
    // The Studio only offers H2–H6, but the schema doesn't police what's
    // already stored — seeded, imported or migrated blocks can still carry
    // `style: "h1"`, and @portabletext/react's default would render a real
    // `<h1>` right next to the page's own. Demote it to the H2 renderer so the
    // outline stays single-rooted and no level is skipped. Same slug, so
    // existing anchors keep resolving.
    h1: ({ children, value }) => {
      const slug = headingSlug(slugs, value);

      return (
        <h2
          className="mt-12 mb-8 scroll-m-20 text-4xl leading-[48px] font-medium tracking-[-0.24px] first:mt-0"
          id={slug}
        >
          {children}
        </h2>
      );
    },
    h2: ({ children, value }) => {
      const slug = headingSlug(slugs, value);

      return (
        <h2
          className="mt-12 mb-8 scroll-m-20 text-4xl leading-[48px] font-medium tracking-[-0.24px] first:mt-0"
          id={slug}
        >
          {children}
        </h2>
      );
    },
    h3: ({ children, value }) => {
      const slug = headingSlug(slugs, value);

      return (
        <h3
          className="scroll-m-20 text-3xl leading-10 font-medium tracking-[-0.24px]"
          id={slug}
        >
          {children}
        </h3>
      );
    },
  } satisfies Record<string, PortableTextBlockComponent>;
}

/** The H4–H6 renderers of `headingBlocks`. */
function smallHeadingBlocks(slugs: HeadingSlugs) {
  return {
    h4: ({ children, value }) => {
      const slug = headingSlug(slugs, value);

      return (
        <h4
          className="scroll-m-20 text-2xl leading-8 font-medium tracking-[-0.24px]"
          id={slug}
        >
          {children}
        </h4>
      );
    },
    h5: ({ children, value }) => {
      const slug = headingSlug(slugs, value);

      return (
        <h5 className="scroll-m-20 text-xl leading-7 font-medium" id={slug}>
          {children}
        </h5>
      );
    },
    h6: ({ children, value }) => {
      const slug = headingSlug(slugs, value);

      return (
        <h6 className="scroll-m-20 text-lg leading-7 font-medium" id={slug}>
          {children}
        </h6>
      );
    },
  } satisfies Record<string, PortableTextBlockComponent>;
}

const components: Partial<PortableTextReactComponents> = {
  // Table cells reuse these components with no document around them, so
  // their headings get plain slugs; RichText swaps in the document's map.
  block: headingBlocks(new Map()),
  marks: {
    code: ({ children }) => (
      <code className="rounded-none border border-border bg-zinc-200 px-1.5 py-0.5 font-mono text-[0.85em] text-foreground before:content-none after:content-none lg:whitespace-nowrap dark:bg-zinc-800">
        {children}
      </code>
    ),
    customLink: ({
      children,
      value,
    }: PortableTextMarkComponentProps<CustomLinkMark>) => {
      const safeHref = sanitizeHref(value?.href);
      const newTab = value?.openInNewTab === true;

      if (!safeHref || safeHref === "#") {
        return (
          <span className="underline decoration-dotted underline-offset-2">
            Link Broken
          </span>
        );
      }

      return (
        // The anchor text is the accessible name. An `aria-label` here would
        // replace it with a raw URL, which is what a screen reader would then
        // read out in place of the words the author wrote.
        <Link
          className="underline decoration-dotted underline-offset-2"
          href={safeHref}
          prefetch={false}
          rel={newTab ? "noopener noreferrer" : undefined}
          target={newTab ? "_blank" : "_self"}
        >
          {children}
          {newTab ? (
            <span className="sr-only"> (opens in a new tab)</span>
          ) : null}
        </Link>
      );
    },
  },
  types: {
    code: ({
      value,
    }: PortableTextTypeComponentProps<CodeBlockValue & { _type: "code" }>) => {
      if (!value.code) {
        return null;
      }

      return (
        <CodeBlock
          code={value.code}
          filename={value.filename}
          language={value.language}
        />
      );
    },
    image: ({ value }: PortableTextTypeComponentProps<RichTextImage>) => {
      if (!value.id) {
        return null;
      }

      return (
        <figure className="my-4">
          <SanityImage
            className="h-auto w-full"
            height={900}
            image={value}
            sizes="(min-width: 1024px) 900px, calc(100vw - 40px)"
            width={1600}
          />
          {value.caption && (
            <figcaption className="mt-2 text-center text-sm text-zinc-500 dark:text-zinc-400">
              {value.caption}
            </figcaption>
          )}
        </figure>
      );
    },
    table: ({
      value,
    }: PortableTextTypeComponentProps<
      TableBlockValue & { _type: "table" }
    >) => (
      <TableBlock
        cellComponents={components}
        headerRows={value.headerRows}
        rows={value.rows}
      />
    ),
  },
  hardBreak: () => <br />,
};

// GROQ projections type block children as optional even though a real
// block always has them, so loosen that field rather than requiring `any`
// casts at every call site that passes raw query results in.
type LooseRichTextBlock = Omit<PortableTextBlock, "children" | "markDefs"> & {
  children?: PortableTextBlock["children"];
  markDefs?: PortableTextBlock["markDefs"] | null;
};

export type RichTextValue = LooseRichTextBlock[] | null | undefined;

export function RichText({
  richText,
  className,
}: Readonly<{
  richText?: RichTextValue;
  className?: string;
}>): JSX.Element | null {
  if (!richText) {
    return null;
  }

  return (
    <div
      className={cn(
        // `strong` is the design's highlight treatment: foreground ink at
        // normal weight, not bold.
        "prose max-w-none prose-zinc dark:prose-invert prose-headings:scroll-m-24 dark:prose-headings:text-zinc-100 prose-h2:first:mt-0 prose-a:decoration-dotted prose-strong:font-normal prose-strong:text-foreground",
        className,
      )}
    >
      <PortableText
        components={{
          ...components,
          block: headingBlocks(getHeadingSlugs(richText)),
        }}
        onMissingComponent={(_, { nodeType, type }) => {
          logger.warn(`Missing component: ${nodeType} for type: ${type}`);
        }}
        value={richText}
      />
    </div>
  );
}
