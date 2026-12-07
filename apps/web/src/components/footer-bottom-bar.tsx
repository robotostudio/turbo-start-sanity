import { normalizedLogoHeight } from "@workspace/sanity-blocks/internal/logo-height";
import { NewTabNote } from "@workspace/sanity-blocks/internal/new-tab-note";
import { sanitizeHref } from "@workspace/sanity-blocks/internal/safe-href";
import { SanityImage } from "@workspace/sanity-blocks/internal/sanity-image";
import type {
  QueryFooterDataResult,
  QueryGlobalSeoSettingsResult,
} from "@workspace/sanity/types";
import type { JSX } from "react";

import { FooterThemeToggle } from "@/components/footer-theme-toggle";

type FooterData = NonNullable<QueryFooterDataResult>;

type Credit = NonNullable<FooterData["credits"]>[number];

/** A credit's label, and its logo when it has one. */
function CreditContent({ item }: Readonly<{ item: Credit }>) {
  const logoHeight = normalizedLogoHeight(item.logo, {
    base: 34,
    min: 11,
    max: 18,
  });

  return (
    <span className="flex items-center gap-1 whitespace-nowrap">
      {item.label}
      {item.logo?.id && (
        <span className="flex shrink-0 items-center">
          <SanityImage
            className="w-auto max-w-none rounded-none! object-contain"
            height={logoHeight}
            image={item.logo}
            loading="lazy"
            style={{ height: logoHeight }}
            width={75}
          />
        </span>
      )}
    </span>
  );
}

/** One credit, linked when it has a URL, after a divider unless it is first. */
function FooterCredit({
  item,
  isFirst,
}: Readonly<{ item: Credit; isFirst: boolean }>) {
  const creditHref = sanitizeHref(item.url);

  return (
    <>
      {!isFirst && (
        <span
          aria-hidden="true"
          className="hidden h-4 w-px shrink-0 bg-accent-green-foreground/30 sm:block"
        />
      )}
      {creditHref ? (
        <a
          className="focus-ring rounded-none hover:opacity-90 focus-visible:outline-accent-green-foreground!"
          href={creditHref}
          rel="noopener noreferrer"
          target="_blank"
        >
          <CreditContent item={item} />
          <NewTabNote />
        </a>
      ) : (
        <CreditContent item={item} />
      )}
    </>
  );
}

/** The copyright line, the credits and the theme toggle. */
export function FooterBottomBar({
  copyright,
  credits,
  siteTitle,
  year,
}: Readonly<{
  copyright: FooterData["copyright"];
  credits: FooterData["credits"];
  siteTitle: NonNullable<QueryGlobalSeoSettingsResult>["siteTitle"];
  year: number;
}>): JSX.Element {
  return (
    <div className="relative z-10 container pt-6 pb-6 lg:my-12 lg:pt-8 lg:pb-8">
      <div className="grid grid-cols-[1fr_auto] items-center gap-x-4 text-start lg:flex lg:flex-row lg:items-center lg:justify-between lg:gap-4">
        <p className="row-start-2 text-sm tracking-[0.24px] text-accent-green-foreground/80 lg:row-auto">
          {copyright || `© ${year} ${siteTitle}. All rights reserved.`}
        </p>
        <div className="contents lg:flex lg:flex-row lg:items-center lg:gap-4">
          {credits && credits.length > 0 && (
            <div className="col-span-2 row-start-1 flex flex-wrap items-center gap-x-4 gap-y-2 pb-10 text-sm tracking-[0.24px] text-accent-green-foreground/70 lg:col-auto lg:row-auto lg:flex-nowrap lg:pb-0">
              {credits.map((item, index) => (
                <FooterCredit
                  isFirst={index === 0}
                  item={item}
                  key={item._key}
                />
              ))}
            </div>
          )}
          <div className="col-start-2 row-start-2 justify-self-end lg:col-auto lg:row-auto">
            <FooterThemeToggle />
          </div>
        </div>
      </div>
    </div>
  );
}
