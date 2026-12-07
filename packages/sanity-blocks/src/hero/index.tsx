import { BlockEyebrow } from "@workspace/sanity-blocks/internal/block-eyebrow";
import type { RichTextValue } from "@workspace/sanity-blocks/internal/rich-text";
import { RichText } from "@workspace/sanity-blocks/internal/rich-text";
import type { ButtonProps } from "@workspace/sanity-blocks/internal/sanity-buttons";
import { SanityButtons } from "@workspace/sanity-blocks/internal/sanity-buttons";
import { cn } from "@workspace/tailwind-config/utils";
import type { JSX, ReactNode } from "react";
import { Suspense } from "react";

import { muxPlaybackId } from "../internal/mux";
import { bannerFill, HeroPosters } from "./hero-posters";
import type { HeroVideoData, HeroVideoVariant } from "./hero-video";
import { HeroVideo, HeroVideoToggle } from "./hero-video";
import { hasVideoSource } from "./media-type";

export type { HeroVideoData, HeroVideoVariant } from "./hero-video";

export interface HeroBlockProps {
  badge?: string | null;
  buttons?: ButtonProps[] | null;
  dataSanity?: string;
  isFirst?: boolean;
  richText?: RichTextValue;
  title?: string | null;
  video?: HeroVideoData | null;
}

/**
 * Client props are serialized into the page, so a variant keeps its Mux data
 * only when `muxPlaybackId` would play it: a signed or DRM ID stays out of
 * the page. It is not secret: the dataset is public, so anyone can still read
 * it from Sanity. This keeps the page from shipping an ID it never plays.
 */
function withPlayableMux(
  variant?: HeroVideoVariant | null,
): HeroVideoVariant | null | undefined {
  return variant?.mux && !muxPlaybackId(variant.mux)
    ? { ...variant, mux: null }
    : variant;
}

/** The poster with the clip over it, once the clip can play. */
function HeroBanner({
  clientVideo,
  eager,
  video,
}: Readonly<{
  clientVideo?: HeroVideoData | null;
  eager: boolean;
  video?: HeroVideoData | null;
}>) {
  return (
    <>
      <HeroPosters eager={eager} video={video} />
      <Suspense fallback={null}>
        <HeroVideo className={bannerFill} video={clientVideo} />
      </Suspense>
    </>
  );
}

/** The badge, title, text and buttons under the banner. */
function HeroCopy({
  badge,
  buttons,
  isFirst,
  richText,
  title,
}: Readonly<
  Pick<HeroBlockProps, "badge" | "buttons" | "richText" | "title"> & {
    isFirst: boolean;
  }
>) {
  // Only the hero that leads the page holds its one h1.
  const Heading = isFirst ? "h1" : "h2";

  return (
    <div className="container grid gap-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end lg:gap-12">
      <div className="grid gap-5">
        <BlockEyebrow eyebrow={badge} />
        {title ? (
          <Heading
            className="max-w-[827px] hero-enter text-4xl leading-[1.1] font-normal tracking-[-0.24px] text-pretty break-words text-foreground sm:text-5xl lg:text-[64px]"
            data-inline-edit
          >
            {title}
          </Heading>
        ) : null}
        <RichText
          className="max-w-[633px] hero-enter body-text text-muted-foreground [animation-delay:80ms]"
          richText={richText}
        />
      </div>
      <SanityButtons
        buttonClassName="h-auto w-full px-5 py-2 text-xl leading-8 sm:w-auto"
        buttons={buttons}
        className="hero-enter gap-3 [animation-delay:160ms] sm:flex-row lg:justify-end"
      />
    </div>
  );
}

interface HeroLayoutProps {
  banner: ReactNode;
  bannerFloor: string;
  copy: ReactNode;
  dataSanity?: string;
  toggle: ReactNode;
}

/** A hero further down the page: a plain section, banner over copy. */
function HeroSectionLayout({
  banner,
  bannerFloor,
  copy,
  toggle,
}: Readonly<HeroLayoutProps>) {
  return (
    <section className="relative flex min-h-svh flex-col bg-background">
      <div className={cn("relative flex-1 overflow-hidden", bannerFloor)}>
        {banner}
      </div>
      <div className="relative z-10 bg-background pt-6 pb-8 md:pt-8 md:pb-12">
        {toggle}
        {copy}
      </div>
    </section>
  );
}

/** The hero that leads the page: a pinned banner the copy scrolls up over. */
function LeadingHeroLayout({
  banner,
  bannerFloor,
  copy,
  dataSanity,
  toggle,
}: Readonly<HeroLayoutProps>) {
  return (
    <>
      <div
        className={cn(
          "relative z-0 h-[calc(100svh-var(--hero-copy))] overflow-hidden bg-background hero-park lg:sticky lg:top-0",
          bannerFloor,
        )}
        data-sanity={dataSanity}
      >
        <div className="absolute inset-0 hero-blur">{banner}</div>
      </div>
      <div
        className="relative z-10 bg-background pt-6 pb-8 md:pt-8 md:pb-12"
        data-sanity={dataSanity}
      >
        {/* On the copy's top edge, outside the banner's blur and clip: it
            rides up with the copy, so the copy never covers it. */}
        {toggle}
        {copy}
      </div>
    </>
  );
}

export function HeroBlock({
  title,
  buttons,
  badge,
  dataSanity,
  richText,
  isFirst = false,
  video,
}: Readonly<HeroBlockProps>): JSX.Element {
  // Room for the pause toggle below the navbar, kept only when there is a
  // video to pause, so a hero without one keeps its old layout.
  const bannerFloor =
    hasVideoSource(video?.light) || hasVideoSource(video?.dark)
      ? "min-h-36 [--hero-banner-floor:9rem]"
      : "min-h-0";

  const clientVideo = video && {
    ...video,
    light: withPlayableMux(video.light),
    dark: withPlayableMux(video.dark),
  };

  const banner = (
    <HeroBanner clientVideo={clientVideo} eager={isFirst} video={video} />
  );

  const copy = (
    <HeroCopy
      badge={badge}
      buttons={buttons}
      isFirst={isFirst}
      richText={richText}
      title={title}
    />
  );

  const toggle = (
    <Suspense fallback={null}>
      <HeroVideoToggle video={clientVideo} />
    </Suspense>
  );

  const Layout = isFirst ? LeadingHeroLayout : HeroSectionLayout;

  return (
    <Layout
      banner={banner}
      bannerFloor={bannerFloor}
      copy={copy}
      dataSanity={dataSanity}
      toggle={toggle}
    />
  );
}
