import { cn } from "@workspace/tailwind-config/utils";
import Link from "next/link";
import type { JSX } from "react";
import { Fragment } from "react";

import { CopyMarkdownButton } from "@/components/copy-markdown-button";
import { JsonLdScript } from "@/components/json-ld";
import type { Crumb } from "@/lib/breadcrumbs";
import { getBaseUrl } from "@/utils";

/**
 * `BreadcrumbList` for the trail. Rendered separately from the visible bar
 * because pages that open with a hero hide the bar by design but still need the
 * structured data — otherwise Google shows the bare URL in place of a trail.
 */
export function BreadcrumbsJsonLd({
  crumbs,
}: Readonly<{ crumbs: readonly Crumb[] }>): JSX.Element | null {
  const trail = crumbs.filter((crumb): crumb is Crumb & { label: string } =>
    Boolean(crumb.label),
  );

  if (trail.length < 2) {
    return null;
  }

  const baseUrl = getBaseUrl();

  return (
    <JsonLdScript
      data={{
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: trail.map((crumb, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: crumb.label,
          // Undefined drops out of the JSON.
          item: crumb.href ? `${baseUrl}${crumb.href}` : undefined,
        })),
      }}
      id="breadcrumb-json-ld"
    />
  );
}

const CRUMB_LINK_CLASS =
  "focus-ring inline-flex min-h-10 items-center hover:text-foreground motion-safe:transition-colors motion-safe:duration-150 motion-safe:ease-out";

export function Breadcrumbs({
  crumbs,
  className,
}: Readonly<{
  crumbs: readonly Crumb[];
  className?: string;
}>): JSX.Element | null {
  const trail = crumbs.filter((crumb) => Boolean(crumb.label));

  if (trail.length === 0) {
    return null;
  }

  return (
    <>
      <BreadcrumbsJsonLd crumbs={trail} />
      <div
        className={cn(
          "border-b-[0.75px] border-zinc-200 bg-background dark:border-zinc-900",
          className,
        )}
      >
        <div className="container flex min-h-13 items-center gap-2.5 pt-6 pb-2">
          <nav aria-label="Breadcrumb" className="min-w-0 flex-1">
            <ol className="flex min-w-0 items-center gap-1.5 font-mono text-sm leading-5 font-light tracking-[0.24px] text-muted-foreground uppercase">
              {trail.map((crumb, index) => {
                const isCurrent = index === trail.length - 1;

                return (
                  <Fragment key={crumb.href ?? crumb.label}>
                    {index > 0 ? (
                      <li aria-hidden="true" className="shrink-0 select-none">
                        /
                      </li>
                    ) : null}
                    <li
                      aria-current={isCurrent ? "page" : undefined}
                      className={isCurrent ? "min-w-0 truncate" : "shrink-0"}
                    >
                      {isCurrent || !crumb.href ? (
                        crumb.label
                      ) : (
                        <Link className={CRUMB_LINK_CLASS} href={crumb.href}>
                          {crumb.label}
                        </Link>
                      )}
                    </li>
                  </Fragment>
                );
              })}
            </ol>
          </nav>

          <CopyMarkdownButton />
        </div>
      </div>
    </>
  );
}
