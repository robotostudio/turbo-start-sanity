import { RichText } from "@workspace/sanity-blocks/internal/rich-text";
import { SanityImage } from "@workspace/sanity-blocks/internal/sanity-image";
import { getTableOfContents } from "@workspace/sanity-blocks/internal/table-of-contents";
import type { QueryBlogSlugPageDataResult } from "@workspace/sanity/types";
import type { JSX } from "react";

import { Breadcrumbs } from "@/components/breadcrumbs";
import {
  MobileTableOfContent,
  TableOfContent,
} from "@/components/elements/table-of-content";
import { ArticleJsonLd } from "@/components/json-ld";
import { MAIN_CONTENT_ID } from "@/components/skip-link";
import { formatDate, getBaseUrl } from "@/utils";

type BlogPostData = NonNullable<QueryBlogSlugPageDataResult>;

type BlogPostAuthorData = NonNullable<BlogPostData["authors"]>;

/** The author's avatar, when it has one, and name. */
function BlogPostAuthor({
  name,
  image,
}: Readonly<{ name: string; image: BlogPostAuthorData["image"] }>) {
  return (
    <div className="flex items-center gap-2">
      {image?.id && (
        <span className="inline-block size-6 overflow-hidden rounded-full">
          <SanityImage
            alt=""
            className="size-6 rounded-full object-cover"
            height={24}
            image={image}
            sizes="24px"
            width={24}
          />
        </span>
      )}
      <span className="text-sm text-muted-foreground">{name}</span>
    </div>
  );
}

/** The title, the dates and the author line. */
function BlogPostHeader({
  title,
  publishedDate,
  updatedDate,
  author,
}: Readonly<{
  title: BlogPostData["title"];
  publishedDate: string | null;
  updatedDate: string | null;
  author: BlogPostData["authors"];
}>) {
  return (
    <header className="flex flex-col gap-6">
      <h1 className="text-4xl font-normal tracking-tight text-balance sm:text-5xl lg:text-6xl lg:leading-[1.1]">
        {title}
      </h1>

      <div className="flex flex-col gap-4">
        <dl className="flex flex-col text-sm">
          {publishedDate && (
            <div className="flex gap-1.5">
              <dt className="text-muted-foreground">Published At:</dt>
              <dd className="text-foreground/90">{publishedDate}</dd>
            </div>
          )}
          {updatedDate && (
            <div className="flex gap-1.5">
              <dt className="text-muted-foreground">Last Updated At:</dt>
              <dd className="text-foreground/90">{updatedDate}</dd>
            </div>
          )}
        </dl>

        {author?.name && (
          <BlogPostAuthor image={author.image} name={author.name} />
        )}
      </div>
    </header>
  );
}

export function BlogPostContent({
  data,
}: Readonly<{ data: BlogPostData }>): JSX.Element {
  const { title, richText, publishedAt, updatedAt, _updatedAt } = data;
  const shareUrl = data.slug ? `${getBaseUrl()}${data.slug}` : undefined;
  const tocHeadings = getTableOfContents(richText);

  return (
    <main className="scroll-mt-16 bg-background" id={MAIN_CONTENT_ID}>
      <ArticleJsonLd article={data} />
      <Breadcrumbs
        crumbs={[
          { label: "Home", href: "/" },
          { label: "Blog", href: "/blog" },
          { label: title },
        ]}
      />
      <div className="container flex flex-col gap-16 pt-12 pb-24 md:gap-24 md:pt-16">
        <BlogPostHeader
          author={data.authors}
          publishedDate={formatDate(publishedAt)}
          title={title}
          updatedDate={formatDate(updatedAt ?? _updatedAt)}
        />

        <div className="grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1fr)_390px] lg:gap-32">
          <article className="min-w-0">
            <MobileTableOfContent
              className="mb-12"
              headings={tocHeadings}
              shareTitle={title}
              shareUrl={shareUrl}
            />
            <RichText
              className="prose-lg prose-p:my-0 prose-p:leading-7 prose-p:tracking-[0.013em] prose-li:leading-7 [&_blockquote]:border-none [&_blockquote]:bg-grid-dots [&_blockquote]:p-4 [&_blockquote]:font-normal [&_blockquote]:text-zinc-800 [&_blockquote]:not-italic dark:[&_blockquote]:text-zinc-50 [&_blockquote_p]:my-0 [&_blockquote_p]:bg-background [&_blockquote_p]:p-8 [&_blockquote_p]:text-lg [&_blockquote_p]:leading-7 [&_blockquote_p]:text-muted-foreground [&_blockquote_p]:before:content-none [&_blockquote_p]:after:content-none [&_blockquote_strong]:font-normal [&_blockquote_strong]:text-foreground [&>p+p]:mt-8"
              richText={richText}
            />
          </article>

          <div className="hidden lg:block">
            <div className="sticky top-24">
              <TableOfContent
                headings={tocHeadings}
                shareTitle={title}
                shareUrl={shareUrl}
              />
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
