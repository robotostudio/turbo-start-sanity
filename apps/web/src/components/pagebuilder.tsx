import { env } from "@workspace/env/client";
import { CTABlock } from "@workspace/sanity-blocks/cta/index";
import { FaqAccordion } from "@workspace/sanity-blocks/faq-accordion/index";
import { FeatureCardsWithIcon } from "@workspace/sanity-blocks/feature-cards-icon/index";
import { HeroBlock } from "@workspace/sanity-blocks/hero/index";
import { HeroSplit } from "@workspace/sanity-blocks/hero-split/index";
import { LogoCloud } from "@workspace/sanity-blocks/logo-cloud/index";
import { RichTextBlock } from "@workspace/sanity-blocks/rich-text-block/index";
import { ShowcaseGrid } from "@workspace/sanity-blocks/showcase-grid/index";
import { SocialGrid } from "@workspace/sanity-blocks/social-grid/index";
import { SubscribeNewsletter } from "@workspace/sanity-blocks/subscribe-newsletter/index";
import type { NewsletterSignup } from "@workspace/sanity-blocks/subscribe-newsletter/subscribe-state";
import { VideoFeature } from "@workspace/sanity-blocks/video-feature/index";
import { cn } from "@workspace/tailwind-config/utils";
import { createDataAttribute } from "next-sanity";

import { subscribeNewsletter } from "@/app/actions/subscribe-newsletter";
import { BlockGrid } from "@/components/block-grid";
import { OptimisticBlockOrder } from "@/components/optimistic-block-order-loader";
import { blockKeys } from "@/lib/block-order";
import { isNewsletterConfigured } from "@/lib/newsletter";
import type { PageBuilderBlock, PagebuilderType } from "@/types";

export type PageBuilderProps = {
  readonly pageBuilder?: PageBuilderBlock[];
  readonly id: string;
  readonly type: string;
  /**
   * True when the page was fetched with stega, which only a draft-mode
   * session does. Only then can an editor reorder blocks in Presentation.
   */
  readonly editable: boolean;
  /**
   * False where the page builder sits below the page's own heading, as on
   * the blog index under its h1. No block then takes the leading-hero
   * layout or the page's h1. Defaults to true.
   */
  readonly atPageTop?: boolean;
};

type SanityDataAttributeConfig = {
  readonly id: string;
  readonly type: string;
  readonly path: string;
};

// No provider: an editor sees why the form is missing, a visitor sees none.
function newsletterSignup(editable: boolean): NewsletterSignup {
  if (isNewsletterConfigured()) {
    return { status: "form", action: subscribeNewsletter };
  }
  return { status: editable ? "setup-note" : "hidden" };
}

/**
 * Renders the component for a single block, asserting the query result
 * against its PagebuilderType so a GROQ or schema rename breaks the build
 * instead of silently passing through `any`.
 */
function renderBlockComponent(
  block: PageBuilderBlock,
  isFirst: boolean,
  editable: boolean,
  dataSanity?: string
) {
  switch (block?._type) {
    case "cta":
      return <CTABlock {...(block as PagebuilderType<"cta">)} />;
    case "faqAccordion":
      return <FaqAccordion {...(block as PagebuilderType<"faqAccordion">)} />;
    case "hero":
      return (
        <HeroBlock
          {...(block as PagebuilderType<"hero">)}
          dataSanity={dataSanity}
          isFirst={isFirst}
        />
      );
    case "heroSplit":
      return (
        <HeroSplit
          {...(block as PagebuilderType<"heroSplit">)}
          isFirst={isFirst}
        />
      );
    case "featureCardsIcon":
      return (
        <FeatureCardsWithIcon
          {...(block as PagebuilderType<"featureCardsIcon">)}
        />
      );
    case "subscribeNewsletter":
      return (
        <SubscribeNewsletter
          {...(block as PagebuilderType<"subscribeNewsletter">)}
          signup={newsletterSignup(editable)}
        />
      );
    case "logoCloud":
      return <LogoCloud {...(block as PagebuilderType<"logoCloud">)} />;
    case "socialGrid":
      return <SocialGrid {...(block as PagebuilderType<"socialGrid">)} />;
    case "showcaseGrid":
      return <ShowcaseGrid {...(block as PagebuilderType<"showcaseGrid">)} />;
    case "richTextBlock":
      return <RichTextBlock {...(block as PagebuilderType<"richTextBlock">)} />;
    case "videoFeature":
      return <VideoFeature {...(block as PagebuilderType<"videoFeature">)} />;
    default:
      return null;
  }
}

function createSanityDataAttribute(config: SanityDataAttributeConfig): string {
  return createDataAttribute({
    id: config.id,
    baseUrl: env.NEXT_PUBLIC_SANITY_STUDIO_URL,
    projectId: env.NEXT_PUBLIC_SANITY_PROJECT_ID,
    dataset: env.NEXT_PUBLIC_SANITY_DATASET,
    type: config.type,
    path: config.path,
  }).toString();
}

function UnknownBlockError({ blockType }: { blockType: string }) {
  return (
    <div
      aria-label={`Unknown block type: ${blockType}`}
      className="flex items-center justify-center rounded-lg border-2 border-muted-foreground/20 border-dashed bg-muted p-8 text-center text-muted-foreground"
      role="alert"
    >
      <div className="space-y-2">
        <p>Component not found for block type:</p>
        <code className="rounded bg-background px-2 py-1 font-mono text-sm">
          {blockType}
        </code>
      </div>
    </div>
  );
}

function renderBlock(
  block: PageBuilderBlock,
  isFirst: boolean,
  id: string,
  type: string,
  editable: boolean
) {
  // The leading hero's wrapper is `display: contents` so the banner pins
  // against this grid, and a box-less element measures 0x0 in the visual
  // editing overlay, so it is unselectable and undraggable. Hand the attribute to the
  // hero instead, which puts it on the banner box.
  const isLeadingHero = isFirst && block?._type === "hero";
  const dataSanity =
    block &&
    createSanityDataAttribute({
      id,
      type,
      path: `pageBuilder[_key=="${block._key}"]`,
    });
  const content =
    block &&
    renderBlockComponent(
      block,
      isFirst,
      editable,
      isLeadingHero ? dataSanity : undefined
    );

  if (!content) {
    return <UnknownBlockError blockType={block?._type ?? "unknown"} />;
  }

  return (
    <div
      className={cn(
        "min-w-0",
        isLeadingHero ? "contents" : "relative z-10 bg-background"
      )}
      data-sanity={isLeadingHero ? undefined : dataSanity}
    >
      {content}
    </div>
  );
}

/**
 * Renders every block on the server. A visitor gets the grid as plain
 * server HTML. In Presentation, the rendered nodes go to the small client
 * `OptimisticBlockOrder` instead, so block components and their
 * dependencies never ship to the browser through the page builder.
 */
export function PageBuilder({
  pageBuilder: initialBlocks = [],
  id,
  type,
  editable,
  atPageTop = true,
}: PageBuilderProps) {
  if (!initialBlocks.length) {
    return null;
  }

  const keys = blockKeys(initialBlocks);
  const blocks = initialBlocks.map((block, index) =>
    renderBlock(block, atPageTop && index === 0, id, type, editable)
  );
  const dataSanity = createSanityDataAttribute({
    id,
    type,
    path: "pageBuilder",
  });

  if (!editable) {
    const byKey = new Map(keys.map((key, index) => [key, blocks[index]]));
    return <BlockGrid blocks={byKey} dataSanity={dataSanity} keys={keys} />;
  }

  return (
    <OptimisticBlockOrder
      blocks={blocks}
      dataSanity={dataSanity}
      documentId={id}
      initialKeys={keys}
    />
  );
}
