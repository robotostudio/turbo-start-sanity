"use client";

import { cn } from "@workspace/tailwind-config/utils";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { JSX } from "react";
import { startTransition, useOptimistic } from "react";

export interface PaginationProps {
  currentPage: number;
  totalPages: number;
  basePath?: string;
}

type BlogPaginationProps = PaginationProps & {
  className?: string;
  category?: string;
};

type PaginationItem = number | "ellipsis-start" | "ellipsis-end";

function generatePaginationItems(
  currentPage: number,
  totalPages: number,
): PaginationItem[] {
  const items: PaginationItem[] = [];
  const delta = 2; // Number of pages to show around current page

  if (totalPages <= 7) {
    for (let i = 1; i <= totalPages; i++) {
      items.push(i);
    }
  } else {
    items.push(1);

    if (currentPage - delta > 2) {
      items.push("ellipsis-start");
    }

    const start = Math.max(2, currentPage - delta);
    const end = Math.min(totalPages - 1, currentPage + delta);

    for (let i = start; i <= end; i++) {
      items.push(i);
    }

    if (currentPage + delta < totalPages - 1) {
      items.push("ellipsis-end");
    }

    if (totalPages > 1) {
      items.push(totalPages);
    }
  }

  return items;
}

const navLabelBase = "font-light text-base leading-5 transition-colors";

/** `Link`'s `onNavigate`: it runs before the router navigates. */
type NavigateHandler = (event: { preventDefault: () => void }) => void;

/** Previous or Next, as a link to that page. */
function StepLink({
  label,
  href,
  onNavigate,
  children,
}: Readonly<{
  label: string;
  href: string;
  onNavigate: NavigateHandler;
  children: string;
}>) {
  return (
    <Link
      aria-label={label}
      className={cn(
        navLabelBase,
        "focus-ring rounded-none text-muted-foreground hover:text-foreground",
      )}
      href={href}
      onNavigate={onNavigate}
    >
      {children}
    </Link>
  );
}

/** Next, greyed out on the last page. */
function NoNextPage() {
  return (
    <span
      aria-disabled="true"
      className={cn(
        navLabelBase,
        "pointer-events-none text-muted-foreground/40 select-none",
      )}
    >
      Next
    </span>
  );
}

/** One page number: the current page as plain text, any other as a link. */
function PageNumber({
  page,
  current,
  href,
  onNavigate,
}: Readonly<{
  page: number;
  current: boolean;
  href: string;
  onNavigate: NavigateHandler;
}>) {
  if (current) {
    return (
      <span
        aria-current="page"
        className="flex items-center justify-center rounded-none border border-foreground px-2 pt-0.5 pb-1 font-mono text-base leading-5 text-foreground dark:border-accent-green dark:text-accent-green"
      >
        {page}
      </span>
    );
  }

  return (
    <Link
      aria-label={`Go to page ${page}`}
      className="focus-ring rounded-none px-0.5 font-mono text-base leading-5 font-light text-muted-foreground transition-colors hover:text-foreground"
      href={href}
      onNavigate={onNavigate}
    >
      {page}
    </Link>
  );
}

function pageUrl(
  basePath: string,
  category: string | undefined,
  page: number,
): string {
  const params = new URLSearchParams();

  if (category) {
    params.set("category", category);
  }

  if (page > 1) {
    params.set("page", String(page));
  }

  const query = params.toString();

  return query ? `${basePath}?${query}` : basePath;
}

/** A page link's target and its click handler. */
interface PageLink {
  href: string;
  onNavigate: NavigateHandler;
}

interface PageNavigation {
  /** The page the bar shows: the clicked one, before the router lands. */
  shownPage: number;
  linkTo: (page: number) => PageLink;
}

function usePageNavigation(
  currentPage: number,
  basePath: string,
  category: string | undefined,
): PageNavigation {
  const router = useRouter();
  const [shownPage, setShownPage] = useOptimistic(currentPage);

  const linkTo = (page: number): PageLink => ({
    href: pageUrl(basePath, category, page),
    onNavigate: (event) => {
      event.preventDefault();
      startTransition(() => {
        setShownPage(page);
        router.push(pageUrl(basePath, category, page), { scroll: false });
      });
    },
  });

  return { shownPage, linkTo };
}

/** The page numbers, with an ellipsis for each gap. */
function PageItems({
  items,
  shownPage,
  linkTo,
}: Readonly<{
  items: PaginationItem[];
  shownPage: number;
  linkTo: PageNavigation["linkTo"];
}>) {
  return (
    <>
      {items.map((item) =>
        item === "ellipsis-start" || item === "ellipsis-end" ? (
          <span
            aria-hidden="true"
            className="font-mono text-base leading-5 font-light text-muted-foreground"
            key={item}
          >
            &hellip;
          </span>
        ) : (
          <PageNumber
            current={item === shownPage}
            key={item}
            page={item}
            {...linkTo(item)}
          />
        ),
      )}
    </>
  );
}

export function BlogPagination({
  currentPage,
  totalPages,
  basePath = "/blog",
  className,
  category,
}: BlogPaginationProps): JSX.Element {
  const { shownPage, linkTo } = usePageNavigation(
    currentPage,
    basePath,
    category,
  );

  return (
    <nav
      aria-label="Blog pagination"
      className={cn("flex items-center justify-start gap-5", className)}
    >
      {shownPage > 1 ? (
        <StepLink
          label={`Previous page, page ${shownPage - 1}`}
          {...linkTo(shownPage - 1)}
        >
          Previous
        </StepLink>
      ) : null}

      <PageItems
        items={generatePaginationItems(shownPage, totalPages)}
        linkTo={linkTo}
        shownPage={shownPage}
      />

      {shownPage < totalPages ? (
        <StepLink
          label={`Next page, page ${shownPage + 1}`}
          {...linkTo(shownPage + 1)}
        >
          Next
        </StepLink>
      ) : (
        <NoNextPage />
      )}
    </nav>
  );
}
