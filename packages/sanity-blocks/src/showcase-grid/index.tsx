import type { SanityImageData } from "@workspace/sanity-blocks/internal/sanity-image";
import { resolveAssetId } from "@workspace/sanity-blocks/internal/sanity-image-asset";
import { cn } from "@workspace/tailwind-config/utils";
import type { JSX } from "react";

import { NewTabNote } from "../internal/new-tab-note";
import { sanitizeHref } from "../internal/safe-href";
import { FeaturedBanner } from "./featured-banner";
import { AttributionMark, ScreenshotImage } from "./showcase-media";
import type { CardView, ImageSource } from "./showcase-media";

export interface ShowcaseGridItem {
  _key: string;
  siteName?: string | null;
  url?: string | null;
  category?: string | null;
  screenshot?: SanityImageData | null;
  attributionLogo?: SanityImageData | null;
  featured?: boolean | null;
}

export interface ShowcaseGridProps {
  title?: string | null;
  description?: string | null;
  items?: ShowcaseGridItem[] | null;
}

// Gate on the same canonical validity as SanityImage/resolveAssetId; the local
// type guard only exists to narrow away null/undefined for the call sites.
function hasValidAssetId(
  image: SanityImageData | null | undefined,
): image is SanityImageData {
  return Boolean(resolveAssetId(image));
}

function cmsToView(item: ShowcaseGridItem): CardView {
  const name = item.siteName || "Untitled";

  const screenshot: ImageSource = hasValidAssetId(item.screenshot)
    ? { kind: "sanity", image: item.screenshot }
    : { kind: "none" };

  return {
    id: item._key,
    name,
    url: sanitizeHref(item.url) ?? null,
    category: item.category?.trim() || null,
    screenshot,
    logo: hasValidAssetId(item.attributionLogo) ? item.attributionLogo : null,
  };
}

function ShowcaseHeader({
  title,
  description,
}: Readonly<{
  title?: string | null;
  description?: string | null;
}>) {
  if (!(title || description)) {
    return null;
  }

  return (
    <div className="mx-auto flex max-w-4xl flex-col items-center gap-4 text-center">
      {title ? (
        <h2
          className="block-title text-balance lg:text-[64px] lg:leading-[1.1]"
          data-inline-edit
        >
          {title}
        </h2>
      ) : null}
      {description ? (
        <p className="max-w-xl body-text text-pretty text-muted-foreground">
          {description}
        </p>
      ) : null}
    </div>
  );
}

function CardCaption({
  item,
  clickable,
}: Readonly<{ item: CardView; clickable: boolean }>) {
  const hoverText =
    clickable &&
    "group-hover:text-accent-green-foreground group-focus-visible:text-accent-green-foreground";

  return (
    <div className="relative flex items-center justify-between gap-3 overflow-hidden bg-background px-4 py-3">
      {clickable ? (
        <span
          aria-hidden="true"
          className="absolute inset-0 origin-bottom scale-y-0 bg-accent-green group-hover:scale-y-100 group-focus-visible:scale-y-100"
        />
      ) : null}

      <div className="relative flex min-w-0 items-center gap-2">
        <AttributionMark decorative={clickable} item={item} />
        <span
          className={cn(
            "truncate text-base leading-6 font-normal tracking-[-0.015em] text-foreground",
            hoverText,
          )}
        >
          {item.name}
        </span>
      </div>

      {item.category ? (
        <span
          className={cn(
            "relative shrink-0 text-base leading-6 font-normal text-muted-foreground",
            hoverText,
          )}
        >
          {item.category}
        </span>
      ) : null}
    </div>
  );
}

function ShowcaseCard({ item }: Readonly<{ item: CardView }>) {
  const clickable = Boolean(item.url);

  const body = (
    <div className="flex flex-col bg-background">
      <div
        className="relative aspect-video w-full overflow-hidden bg-muted before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:z-10 before:h-28 before:bg-gradient-to-b before:from-black/60 before:to-transparent before:content-['']"
        data-nav-contrast="dark"
      >
        <ScreenshotImage
          decorative={clickable}
          loading="lazy"
          name={item.name}
          screenshot={item.screenshot}
          sizes="(min-width: 1440px) 652px, (min-width: 640px) calc((100vw - 72px) / 2 - 32px), calc(100vw - 72px)"
        />
      </div>
      <CardCaption clickable={clickable} item={item} />
    </div>
  );

  if (clickable && item.url) {
    return (
      <a
        className="group focus-ring flex flex-col bg-grid-dots p-4 text-foreground outline-none"
        href={item.url}
        rel="noopener noreferrer"
        target="_blank"
      >
        <span className="sr-only">{`Visit ${item.name}`}</span>
        {body}
        <NewTabNote />
      </a>
    );
  }

  return (
    <article className="group flex flex-col bg-grid-dots p-4 text-foreground">
      {body}
    </article>
  );
}

/**
 * The items marked featured become banners; with none marked, the first one
 * does. The rest become cards.
 */
function splitFeatured(cmsItems: ShowcaseGridItem[]) {
  const allViews = cmsItems.map(cmsToView);

  const explicitFeaturedKeys = new Set(
    cmsItems.flatMap((item) => (item.featured === true ? [item._key] : [])),
  );

  const featuredItems =
    explicitFeaturedKeys.size > 0
      ? allViews.filter((item) => explicitFeaturedKeys.has(item.id))
      : allViews.slice(0, 1);

  const featuredIds = new Set(featuredItems.map((item) => item.id));
  const cards = allViews.filter((item) => !featuredIds.has(item.id));

  return { cards, featuredItems };
}

export function ShowcaseGrid({
  title,
  description,
  items,
}: Readonly<ShowcaseGridProps>): JSX.Element {
  const label = title?.trim() || "Showcase";
  const { cards, featuredItems } = splitFeatured(items ?? []);

  const [leadBanner, ...trailingBanners] = featuredItems;

  if (featuredItems.length === 0) {
    return (
      <section className="block-section">
        {title ? null : <h2 className="sr-only">{label}</h2>}
        <div className="container">
          <ShowcaseHeader description={description} title={title} />
        </div>
      </section>
    );
  }

  return (
    <section className="block-section">
      {title ? null : <h2 className="sr-only">{label}</h2>}
      <div className="flex flex-col gap-16">
        <div className="container">
          <ShowcaseHeader description={description} title={title} />
        </div>

        {leadBanner ? (
          <FeaturedBanner featured={leadBanner} side="left" />
        ) : null}

        {cards.length > 0 ? (
          <div className="container">
            <div className="grid gap-y-12 sm:grid-cols-2 sm:gap-x-8">
              {cards.map((item) => (
                <ShowcaseCard item={item} key={item.id} />
              ))}
            </div>
          </div>
        ) : null}

        {trailingBanners.map((item, index) => (
          <FeaturedBanner
            featured={item}
            key={item.id}
            side={index % 2 === 0 ? "right" : "left"}
          />
        ))}
      </div>
    </section>
  );
}
