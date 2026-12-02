"use client";

import { useOptimistic } from "@sanity/visual-editing/react";
import { env } from "@workspace/env/client";
import { CTABlock } from "@workspace/sanity-blocks/cta/index";
import { FaqAccordion } from "@workspace/sanity-blocks/faq-accordion/index";
import { FeatureCardsWithIcon } from "@workspace/sanity-blocks/feature-cards-icon/index";
import { HeroSplit } from "@workspace/sanity-blocks/hero-split/index";
import { HeroBlock } from "@workspace/sanity-blocks/hero/index";
import { LogoCloud } from "@workspace/sanity-blocks/logo-cloud/index";
import { RichTextBlock } from "@workspace/sanity-blocks/rich-text-block/index";
import { ShowcaseGrid } from "@workspace/sanity-blocks/showcase-grid/index";
import { SocialGrid } from "@workspace/sanity-blocks/social-grid/index";
import { SubscribeNewsletter } from "@workspace/sanity-blocks/subscribe-newsletter/index";
import { VideoFeature } from "@workspace/sanity-blocks/video-feature/index";
import { cn } from "@workspace/tailwind-config/utils";
import { createDataAttribute } from "next-sanity";
import type { JSX } from "react";

import type { PageBuilderBlock } from "@/types";

export interface PageBuilderProps {
  readonly pageBuilder?: PageBuilderBlock[];
  readonly id: string;
  readonly type: string;
}

interface SanityDataAttributeConfig {
  readonly id: string;
  readonly type: string;
  readonly path: string;
}

/**
 * Renders the component for a single block, asserting the query result
 * against its PagebuilderType so a GROQ or schema rename breaks the build
 * instead of silently passing through `any`.
 */
function renderBlockComponent(
  block: PageBuilderBlock,
  isFirst: boolean,
  dataSanity?: string,
) {
  switch (block._type) {
    case "cta": {
      return <CTABlock {...block} />;
    }

    case "faqAccordion": {
      return <FaqAccordion {...block} />;
    }

    case "hero": {
      return <HeroBlock {...block} dataSanity={dataSanity} isFirst={isFirst} />;
    }

    case "heroSplit": {
      return <HeroSplit {...block} isFirst={isFirst} />;
    }

    case "featureCardsIcon": {
      return <FeatureCardsWithIcon {...block} />;
    }

    case "subscribeNewsletter": {
      return <SubscribeNewsletter {...block} />;
    }

    case "logoCloud": {
      return <LogoCloud {...block} />;
    }

    case "socialGrid": {
      return <SocialGrid {...block} />;
    }

    case "showcaseGrid": {
      return <ShowcaseGrid {...block} />;
    }

    case "richTextBlock": {
      return <RichTextBlock {...block} />;
    }

    case "videoFeature": {
      return <VideoFeature {...block} />;
    }

    default: {
      return null;
    }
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

function UnknownBlockError({
  blockType,
  blockKey,
}: {
  blockType: string;
  blockKey: string;
}) {
  return (
    <div
      aria-label={`Unknown block type: ${blockType}`}
      className="flex items-center justify-center rounded-lg border-2 border-dashed border-muted-foreground/20 bg-muted p-8 text-center text-muted-foreground"
      key={`${blockType}-${blockKey}`}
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

/**
 * The raw document off the mutation stream, typed only as far as the reorder
 * reads it. Nothing validates it: a document may arrive empty, and an
 * item may lack its `_key` mid-edit, so the guards below stay.
 */
interface RawPageBuilderDocument {
  readonly pageBuilder?: ({ readonly _key?: string } | null)[] | null;
}

/** Stable, so a page with no blocks hands `useOptimistic` the same array. */
const NO_BLOCKS: PageBuilderBlock[] = [];

function useOptimisticPageBuilder(
  initialBlocks: PageBuilderBlock[],
  documentId: string,
) {
  return useOptimistic<
    PageBuilderBlock[],
    RawPageBuilderDocument | null | undefined
  >(initialBlocks, (currentBlocks, action) => {
    // `action` comes off the mutation stream unvalidated, so a truthy
    // non-array `pageBuilder` would throw out of `for...of` mid-render.
    const rawBlocks = action.document?.pageBuilder;

    if (action.id !== documentId || !Array.isArray(rawBlocks)) {
      return currentBlocks;
    }

    // The action carries the raw document, not the GROQ projection the page
    // rendered from, so only its `_key` order is usable — take that and keep
    // the resolved blocks. Keys with no resolved block (a just-inserted one)
    // are dropped until revalidation projects them.
    const resolved = new Map(currentBlocks.map((block) => [block._key, block]));

    const reordered: PageBuilderBlock[] = [];

    for (const raw of rawBlocks) {
      const block = raw?._key ? resolved.get(raw._key) : undefined;

      if (block) {
        reordered.push(block);
      }
    }

    return reordered;
  });
}

function useBlockRenderer(id: string, type: string) {
  const createBlockDataAttribute = (blockKey: string) =>
    createSanityDataAttribute({
      id,
      type,
      path: `pageBuilder[_key=="${blockKey}"]`,
    });

  const renderBlock = (block: PageBuilderBlock, index: number) => {
    // The leading hero's wrapper is `display: contents` so the banner pins
    // against this grid, and a box-less element measures 0x0 in the visual
    // editing overlay — unselectable, undraggable. Hand the attribute to the
    // hero instead, which puts it on the banner box.
    const isLeadingHero = index === 0 && block._type === "hero";
    const dataSanity = createBlockDataAttribute(block._key);

    const content = renderBlockComponent(
      block,
      index === 0,
      isLeadingHero ? dataSanity : undefined,
    );

    if (!content) {
      return (
        <UnknownBlockError
          blockKey={block._key}
          blockType={block._type}
          key={`${block._type}-${block._key}`}
        />
      );
    }

    return (
      <div
        className={cn(
          "min-w-0",
          isLeadingHero ? "contents" : "relative z-10 bg-background",
        )}
        data-sanity={isLeadingHero ? undefined : dataSanity}
        key={`${block._type}-${block._key}`}
      >
        {content}
      </div>
    );
  };

  return { renderBlock };
}

export function PageBuilder({
  pageBuilder: initialBlocks = NO_BLOCKS,
  id,
  type,
}: PageBuilderProps): JSX.Element | null {
  const blocks = useOptimisticPageBuilder(initialBlocks, id);
  const { renderBlock } = useBlockRenderer(id, type);

  const containerDataAttribute = createSanityDataAttribute({
    id,
    type,
    path: "pageBuilder",
  });

  if (blocks.length === 0) {
    return null;
  }

  return (
    <div
      className="grid min-w-0 grid-cols-1"
      data-sanity={containerDataAttribute}
    >
      {blocks.map(renderBlock)}
    </div>
  );
}
