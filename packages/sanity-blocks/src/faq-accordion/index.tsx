"use client";

import { BlockEyebrow } from "@workspace/sanity-blocks/internal/block-eyebrow";
import { cn } from "@workspace/tailwind-config/utils";
import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { JSX } from "react";

import { AskItem } from "./ask-item";
import { FaqList } from "./faq-list";
import type { FaqItem } from "./faq-list";

export type { FaqItem } from "./faq-list";

export interface FaqCategory {
  _key?: string | null;
  title?: string | null;
  faqs?: FaqItem[] | null;
}

export interface FaqLink {
  _key?: string | null;
  description?: string | null;
  href?: string | null;
  openInNewTab?: boolean | null;
  title?: string | null;
}

export interface FaqAccordionProps {
  _key?: string;
  categories?: FaqCategory[] | null;
  eyebrow?: string | null;
  link?: FaqLink | null;
  subtitle?: string | null;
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
  categories: FaqCategory[];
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

function FaqContactLink({ link }: Readonly<{ link: FaqLink }>) {
  if (!(link.href && (link.description || link.title))) {
    return null;
  }

  const newTab = link.openInNewTab === true;

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {link.title && (
        <p className="text-base text-muted-foreground" data-inline-edit>
          {link.title}
        </p>
      )}
      <Link
        aria-label={link.description || link.title || "Learn more"}
        className="focus-ring group inline-flex items-center gap-2 rounded-full py-1.5 pr-1.5 pl-1 focus-visible:outline-offset-0!"
        href={link.href}
        rel={newTab ? "noopener noreferrer" : undefined}
        target={newTab ? "_blank" : "_self"}
      >
        {link.description && (
          <p className="text-base leading-7 font-normal text-foreground">
            {link.description}
          </p>
        )}
        <span className="flex items-center justify-center overflow-hidden rounded-full bg-accent-green p-1.5 text-accent-green-foreground">
          <ArrowUpRight
            className="transition-transform duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] group-hover:rotate-45"
            size={14}
          />
        </span>
      </Link>
    </div>
  );
}

/** The open category's questions, the ask row, and the contact link. */
function FaqAnswers({
  faqs,
  link,
  listKey,
}: Readonly<{ faqs: FaqItem[]; link?: FaqLink | null; listKey: string }>) {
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

export function FaqAccordion({
  _key,
  categories,
  eyebrow,
  title,
  subtitle,
  link,
}: Readonly<FaqAccordionProps>): JSX.Element {
  const [activeIndex, setActiveIndex] = useState(0);

  const validCategories = (categories ?? []).filter(
    (category) => category.faqs?.some((faq) => faq.title) === true,
  );

  const hasCategories = validCategories.length > 0;

  const boundedIndex = hasCategories
    ? Math.min(activeIndex, validCategories.length - 1)
    : 0;

  const activeCategory = validCategories[boundedIndex];
  const activeFaqs = activeCategory?.faqs ?? [];
  // Remounts FaqList per category so the default-open item resets.
  const accordionKey = `faq-${_key}-${activeCategory?._key ?? boundedIndex}`;

  return (
    <section className="block-section" id="faq">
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
                onSelect={setActiveIndex}
              />
            )}

            <FaqAnswers faqs={activeFaqs} link={link} listKey={accordionKey} />
          </div>
        </div>
      </div>
    </section>
  );
}
