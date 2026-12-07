"use client";

import { BlockEyebrow } from "@workspace/sanity-blocks/internal/block-eyebrow";
import { cn } from "@workspace/tailwind-config/utils";
import { useEffect, useEffectEvent, useState } from "react";
import type { JSX } from "react";

import { AskItem } from "./ask-item";
import {
  faqCategoryIndexFromSearch,
  searchWithFaqCategory,
} from "./faq-category-param";
import { FaqContactLink } from "./faq-contact-link";
import { FaqList } from "./faq-list";
import type { ClientFaqItem } from "./faq-list";
import type { FaqAccordionProps, FaqLink } from "./index";

export type { ClientFaqItem } from "./faq-list";

export interface ClientFaqCategory {
  _key?: string | null;
  faqs: ClientFaqItem[];
  title?: string | null;
}

/** One numbered category button; the active one is filled. */
function CategoryTab({
  index,
  isActive,
  onSelect,
  title,
}: Readonly<{
  index: number;
  isActive: boolean;
  onSelect: (index: number) => void;
  title?: string | null;
}>) {
  const number = String(index + 1).padStart(2, "0");

  return (
    <button
      aria-pressed={isActive}
      className="focus-ring group flex w-full items-center gap-2 rounded-none px-1 py-0.5 text-left"
      onClick={() => onSelect(index)}
      type="button"
    >
      <span
        className={cn(
          "shrink-0 px-1 py-px font-mono text-sm leading-5 font-light tracking-[0.28px] uppercase",
          isActive
            ? "bg-accent-green text-accent-green-foreground"
            : "text-muted-foreground group-hover:bg-foreground group-hover:text-background",
        )}
      >
        {number}
      </span>
      <span
        className={cn(
          "font-mono text-sm leading-5 font-light tracking-[0.28px] uppercase",
          isActive
            ? "text-zinc-900 dark:text-zinc-100"
            : "text-muted-foreground group-hover:text-foreground",
        )}
      >
        {title}
      </span>
    </button>
  );
}

function CategoryTabs({
  categories,
  activeIndex,
  onSelect,
}: Readonly<{
  categories: ClientFaqCategory[];
  activeIndex: number;
  onSelect: (index: number) => void;
}>) {
  return (
    <div className="flex h-full min-w-0 flex-col gap-6">
      <ul className="grid gap-1">
        {categories.map((category, index) => (
          <li key={`faq-category-${category._key ?? index}`}>
            <CategoryTab
              index={index}
              isActive={index === activeIndex}
              onSelect={onSelect}
              title={category.title}
            />
          </li>
        ))}
      </ul>
      <div
        aria-hidden="true"
        className="hidden w-full max-w-[149px] flex-1 bg-grid-dots text-zinc-800 lg:block dark:text-zinc-50"
      />
    </div>
  );
}

function FaqHeader({
  eyebrow,
  title,
  subtitle,
}: Readonly<Pick<FaqAccordionProps, "eyebrow" | "title" | "subtitle">>) {
  return (
    <div className="flex flex-col items-start gap-6">
      <BlockEyebrow eyebrow={eyebrow} />
      {(title || subtitle) && (
        <div className="flex flex-col gap-5">
          {title && (
            <h2
              className="text-4xl leading-tight font-normal tracking-[-0.24px] text-foreground md:text-5xl"
              data-inline-edit
            >
              {title}
            </h2>
          )}
          {subtitle && (
            <p
              className="max-w-xl body-text text-muted-foreground"
              data-inline-edit
            >
              {subtitle}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/** The open category's questions, the ask row, and the contact link. */
function FaqAnswers({
  faqs,
  link,
  listKey,
}: Readonly<{
  faqs: ClientFaqItem[];
  link?: FaqLink | null;
  listKey: string;
}>) {
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <div className="grid content-start gap-4">
        <FaqList faqs={faqs} key={listKey} />
        <AskItem animationDelay={`${Math.min(faqs.length, 8) * 45}ms`} />
      </div>
      {link && <FaqContactLink link={link} />}
    </div>
  );
}

/**
 * The open category: opened from the URL once after hydration, and written
 * back to it on every switch.
 */
function useActiveCategory(categories: ClientFaqCategory[]) {
  const [activeIndex, setActiveIndex] = useState(0);

  // Opens the category the URL names, once, after hydration. Not in useState:
  // the server has no query string here, and the first render must match its
  // HTML. Not on every change either: a live content update would snap the
  // tab back to whatever the URL said.
  const openCategoryFromUrl = useEffectEvent(() => {
    setActiveIndex(
      faqCategoryIndexFromSearch(globalThis.location.search, categories),
    );
  });

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- the URL is read only after hydration: the server has no query string, so the first render must match its HTML.
    openCategoryFromUrl();
  }, []);

  // replaceState, not a push: switching tabs is not a navigation, so Back
  // leaves the page instead of stepping through every tab clicked.
  const selectCategory = (index: number) => {
    setActiveIndex(index);
    const { pathname, search, hash } = globalThis.location;
    const next = searchWithFaqCategory(search, categories, index);

    globalThis.history.replaceState(null, "", `${pathname}${next}${hash}`);
  };

  return [activeIndex, selectCategory] as const;
}

export function FaqAccordionClient({
  _key,
  categories,
  eyebrow,
  title,
  subtitle,
  link,
}: Readonly<
  Omit<FaqAccordionProps, "categories"> & { categories: ClientFaqCategory[] }
>): JSX.Element {
  // Only categories with at least one titled FAQ get a tab.
  const validCategories = categories.filter((category) =>
    category.faqs.some((faq) => faq.title),
  );

  const [activeIndex, selectCategory] = useActiveCategory(validCategories);

  const hasCategories = validCategories.length > 0;

  const boundedIndex = hasCategories
    ? Math.min(activeIndex, validCategories.length - 1)
    : 0;

  const activeCategory = validCategories[boundedIndex];
  const activeFaqs = activeCategory?.faqs || [];
  // Remounts FaqList per category so the default-open item resets.
  const accordionKey = `faq-${_key}-${activeCategory?._key ?? boundedIndex}`;

  return (
    <section className="block-section">
      <div className="container">
        <FaqHeader eyebrow={eyebrow} subtitle={subtitle} title={title} />

        <div className="mt-12 flex flex-col gap-6 lg:mt-16">
          <div
            className={cn(
              "grid grid-cols-1 items-stretch gap-10 lg:gap-16",
              hasCategories && "lg:grid-cols-[minmax(0,12rem)_1fr]",
            )}
          >
            {hasCategories && (
              <CategoryTabs
                activeIndex={boundedIndex}
                categories={validCategories}
                onSelect={selectCategory}
              />
            )}

            <FaqAnswers faqs={activeFaqs} link={link} listKey={accordionKey} />
          </div>
        </div>
      </div>
    </section>
  );
}
