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

export function BlogPagination({
  currentPage,
  totalPages,
  basePath = "/blog",
  className,
  category,
}: BlogPaginationProps): JSX.Element {
  const router = useRouter();
  const [shownPage, setShownPage] = useOptimistic(currentPage);
  const paginationItems = generatePaginationItems(shownPage, totalPages);
  const hasPreviousPage = shownPage > 1;
  const hasNextPage = shownPage < totalPages;

  const getPageUrl = (page: number): string => {
    const params = new URLSearchParams();

    if (category) {
      params.set("category", category);
    }

    if (page > 1) {
      params.set("page", String(page));
    }

    const query = params.toString();

    return query ? `${basePath}?${query}` : basePath;
  };

  const goToPage =
    (page: number) => (event: { preventDefault: () => void }) => {
      event.preventDefault();
      startTransition(() => {
        setShownPage(page);
        router.push(getPageUrl(page), { scroll: false });
      });
    };

  return (
    <nav
      aria-label="Blog pagination"
      className={cn("flex items-center justify-start gap-5", className)}
    >
      {hasPreviousPage ? (
        <Link
          aria-label={`Previous page, page ${shownPage - 1}`}
          className={cn(
            navLabelBase,
            "focus-ring rounded-none text-muted-foreground hover:text-foreground",
          )}
          href={getPageUrl(shownPage - 1)}
          onNavigate={goToPage(shownPage - 1)}
        >
          Previous
        </Link>
      ) : null}

      {paginationItems.map((item) => {
        if (item === "ellipsis-start" || item === "ellipsis-end") {
          return (
            <span
              aria-hidden="true"
              className="font-mono text-base leading-5 font-light text-muted-foreground"
              key={item}
            >
              &hellip;
            </span>
          );
        }

        if (item === shownPage) {
          return (
            <span
              aria-current="page"
              className="flex items-center justify-center rounded-none border border-foreground px-2 pt-0.5 pb-1 font-mono text-base leading-5 text-foreground dark:border-accent-green dark:text-accent-green"
              key={item}
            >
              {item}
            </span>
          );
        }

        return (
          <Link
            aria-label={`Go to page ${item}`}
            className="focus-ring rounded-none px-0.5 font-mono text-base leading-5 font-light text-muted-foreground transition-colors hover:text-foreground"
            href={getPageUrl(item)}
            key={item}
            onNavigate={goToPage(item)}
          >
            {item}
          </Link>
        );
      })}

      {hasNextPage ? (
        <Link
          aria-label={`Next page, page ${shownPage + 1}`}
          className={cn(
            navLabelBase,
            "focus-ring rounded-none text-muted-foreground hover:text-foreground",
          )}
          href={getPageUrl(shownPage + 1)}
          onNavigate={goToPage(shownPage + 1)}
        >
          Next
        </Link>
      ) : (
        <span
          aria-disabled="true"
          className={cn(
            navLabelBase,
            "pointer-events-none text-muted-foreground/40 select-none",
          )}
        >
          Next
        </span>
      )}
    </nav>
  );
}
