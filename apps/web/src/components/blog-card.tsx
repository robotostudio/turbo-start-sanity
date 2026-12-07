import { BlockEyebrow } from "@workspace/sanity-blocks/internal/block-eyebrow";
import { sanitizeHref } from "@workspace/sanity-blocks/internal/safe-href";
import { SanityImage } from "@workspace/sanity-blocks/internal/sanity-image";
import { cn } from "@workspace/tailwind-config/utils";
import Link from "next/link";
import type { JSX, ReactNode } from "react";

import { getBlogCategoryLabel } from "@/lib/blog-categories";
import { hasHeadingText } from "@/lib/heading-text";
import type { Blog } from "@/types";
import { formatDate } from "@/utils";

interface BlogImageProps {
  image: Blog["image"];
  className?: string;
  priority?: boolean;
}

// Only the first featured card can be the LCP. The rest load lazily and keep
// their LQIP preview, so they never compete with it for bandwidth.
function BlogImage({
  image,
  className,
  priority = false,
}: Readonly<BlogImageProps>) {
  // oxlint-disable-next-line typescript/no-unnecessary-condition -- a draft post with no image yet projects `image` as null; the type is non-null only from `Rule.required()`
  if (!image?.id) {
    return null;
  }

  return (
    <SanityImage
      className={cn(
        "absolute inset-0 size-full rounded-none object-cover",
        className,
      )}
      fetchPriority={priority ? "high" : undefined}
      height={600}
      image={image}
      loading={priority ? "eager" : "lazy"}
      sizes="(min-width: 1440px) 700px, (min-width: 1024px) calc((100vw - 40px) / 2), calc(100vw - 40px)"
      width={800}
    />
  );
}

interface BlogCardProps {
  blog: Blog;
}

function BlogDate({
  publishedAt,
  className,
}: Readonly<{
  publishedAt: string | null;
  className?: string;
}>) {
  const formatted = formatDate(publishedAt);

  if (!formatted) {
    return null;
  }

  return (
    <time
      className={cn("text-sm text-zinc-800 dark:text-zinc-200", className)}
      dateTime={publishedAt || ""}
    >
      {formatted}
    </time>
  );
}

function BlogAuthor({
  author,
  className,
}: Readonly<{ author: Blog["authors"]; className?: string }>) {
  if (!author?.name) {
    return null;
  }

  return (
    <div className={cn("flex items-center gap-2", className)}>
      {author.image?.id ? (
        <span className="flex size-6 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted">
          <SanityImage
            alt=""
            className="h-full w-full object-cover"
            height={24}
            image={author.image}
            width={24}
          />
        </span>
      ) : (
        <span className="size-6 shrink-0 rounded-full bg-muted" />
      )}
      <span className="text-sm text-zinc-700 dark:text-zinc-300">
        {author.name}
      </span>
    </div>
  );
}

function BlogCategoryTag({ category }: Readonly<{ category?: string | null }>) {
  const label = getBlogCategoryLabel(category);

  if (!label) {
    return null;
  }

  return (
    <span className="text-sm text-zinc-700 capitalize dark:text-zinc-300">
      {label}
    </span>
  );
}

function BlogMeta({
  publishedAt,
  category,
}: Readonly<{
  publishedAt: string | null;
  category?: string | null;
}>) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <BlogDate publishedAt={publishedAt} />
      <BlogCategoryTag category={category} />
    </div>
  );
}

/** The title, stretched to cover the card as its link; just the title when the
 * slug is no safe href. */
function CardLink({
  href,
  children,
}: Readonly<{ href?: string | null; children: ReactNode }>): ReactNode {
  const safeHref = sanitizeHref(href);

  if (!safeHref) {
    return children;
  }

  return (
    <Link className="outline-none" href={safeHref}>
      <span className="absolute inset-0 z-10" />
      {children}
    </Link>
  );
}

export function FeaturedBlogCard({
  blog,
  priority = false,
}: Readonly<BlogCardProps & { priority?: boolean }>): JSX.Element {
  const { title, publishedAt, slug, description, image, authors, category } =
    blog;

  return (
    <article className="group focus-ring-within relative grid grid-cols-1 border border-border hover-surface transition-colors hover:border-transparent lg:grid-cols-2">
      <div className="flex flex-col justify-between gap-10 p-6 sm:p-8">
        <BlockEyebrow eyebrow="Featured" />
        <div className="grid gap-4">
          <BlogMeta category={category} publishedAt={publishedAt} />
          <h2 className="text-3xl leading-tight font-normal tracking-tight text-balance sm:text-4xl">
            <CardLink href={slug}>{title}</CardLink>
          </h2>
          {description ? (
            <p className="body-text text-muted-foreground">{description}</p>
          ) : null}
          <BlogAuthor author={authors} />
        </div>
      </div>
      <div className="relative order-first min-h-60 overflow-hidden border-b border-border lg:order-last lg:min-h-full lg:border-s lg:border-b-0">
        <BlogImage image={image} priority={priority} />
      </div>
    </article>
  );
}

export function BlogCard({ blog }: BlogCardProps): JSX.Element {
  const { title, publishedAt, slug, description, authors, category } = blog;

  return (
    <article className="group focus-ring-within relative flex flex-col gap-4 border border-border hover-surface p-6 transition-colors hover:border-transparent">
      <BlogMeta category={category} publishedAt={publishedAt} />
      <div className="flex flex-col gap-3">
        <h3 className="text-2xl leading-8.5 font-normal text-zinc-900 dark:text-zinc-50">
          <CardLink href={slug}>{title}</CardLink>
        </h3>
        {description ? (
          <p className="line-clamp-3 body-text text-muted-foreground">
            {description}
          </p>
        ) : null}
      </div>
      <BlogAuthor author={authors} className="mt-auto" />
    </article>
  );
}

export function BlogHeader({
  title,
  description,
}: {
  title: string | null;
  description: string | null;
}): JSX.Element {
  return (
    <div className="grid gap-6">
      {hasHeadingText(title) ? (
        <h1 className="text-4xl font-normal tracking-tight text-balance sm:text-5xl">
          {title}
        </h1>
      ) : null}
      {description ? (
        <p className="max-w-2xl body-text text-muted-foreground">
          {description}
        </p>
      ) : null}
    </div>
  );
}
