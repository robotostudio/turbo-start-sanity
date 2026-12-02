import { cn } from "@workspace/tailwind-config/utils";
import type { ReactNode, JSX } from "react";

import { SearchInput } from "@/components/blog-search";
import { BlogSearchResults } from "@/components/blog-search-results";
import { getBlogCategoryLabel } from "@/lib/blog-categories";
import type { Blog } from "@/types";

interface BlogSearchLayoutProps {
  activeCategory: string;
  categoryFilter: ReactNode;
  featured: JSX.Element[] | null;
  list: ReactNode;
  searchQuery: string;
  searchResults: Blog[];
  showFeatured: boolean;
}

/** Featured posts, collapsed (and inert) while a search or filter is active. */
function FeaturedPosts({
  open,
  posts,
}: Readonly<{ open: boolean; posts: JSX.Element[] }>) {
  return (
    <section
      aria-label="Featured posts"
      className={cn(
        "grid transition-[grid-template-rows,opacity] duration-300 ease-out in-data-filtered:hidden motion-reduce:transition-none",
        open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
      )}
      inert={!open}
    >
      <div className="-mx-1 min-h-0 overflow-hidden">
        <div className="grid gap-8 px-1 pt-10 pb-1">{posts}</div>
      </div>
    </section>
  );
}

/** The live-region line for a search: a count, or none found. */
function searchStatusText(
  searchQuery: string,
  resultCount: number,
  categoryLabel: string | null,
): string {
  const inCategory = categoryLabel ? ` in ${categoryLabel}` : "";
  const plural = resultCount === 1 ? "" : "s";

  if (!searchQuery) {
    return "";
  }

  return resultCount === 0
    ? `No articles found for ${searchQuery}${inCategory}`
    : `${resultCount} article${plural} found for ${searchQuery}${inCategory}`;
}

/** The sticky search box and category filter beside the list. */
function SearchSidebar({
  activeCategory,
  categoryFilter,
  searchQuery,
}: Readonly<
  Pick<
    BlogSearchLayoutProps,
    "activeCategory" | "categoryFilter" | "searchQuery"
  >
>) {
  return (
    <aside className="h-max bg-grid-dots p-4 text-zinc-800 lg:sticky lg:top-24 lg:self-start dark:text-zinc-50">
      <div className="flex flex-col gap-6 bg-background p-4">
        <SearchInput
          category={activeCategory}
          className="max-w-none"
          placeholder="Search…"
          query={searchQuery}
        />
        {categoryFilter}
      </div>
    </aside>
  );
}

/** The list, or the search results with their live-region count. */
function ResultsPane({
  activeCategory,
  list,
  searchQuery,
  searchResults,
}: Readonly<
  Pick<
    BlogSearchLayoutProps,
    "activeCategory" | "list" | "searchQuery" | "searchResults"
  >
>) {
  const hasQuery = searchQuery.length > 0;
  const isDeadEnd = hasQuery && searchResults.length === 0;
  const categoryLabel = getBlogCategoryLabel(activeCategory);

  const searchStatus = searchStatusText(
    searchQuery,
    searchResults.length,
    categoryLabel,
  );

  return (
    <div
      className={cn(
        "grid text-foreground in-data-filtered:invisible",
        isDeadEnd ? "lg:h-0 lg:min-h-full" : "content-start",
      )}
    >
      <output className="sr-only">{searchStatus}</output>
      {hasQuery ? (
        <BlogSearchResults
          categoryLabel={categoryLabel}
          key={searchQuery}
          clearHref={
            activeCategory
              ? `/blog?category=${encodeURIComponent(activeCategory)}`
              : "/blog"
          }
          results={searchResults}
          searchQuery={searchQuery}
        />
      ) : (
        list
      )}
    </div>
  );
}

export function BlogSearchLayout({
  activeCategory,
  categoryFilter,
  featured,
  list,
  searchQuery,
  searchResults,
  showFeatured,
}: Readonly<BlogSearchLayoutProps>): JSX.Element {
  return (
    <>
      {featured ? (
        <FeaturedPosts open={showFeatured && !searchQuery} posts={featured} />
      ) : null}

      <div className="mt-10 grid gap-8 lg:mt-14 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-10">
        <SearchSidebar
          activeCategory={activeCategory}
          categoryFilter={categoryFilter}
          searchQuery={searchQuery}
        />

        <ResultsPane
          activeCategory={activeCategory}
          list={list}
          searchQuery={searchQuery}
          searchResults={searchResults}
        />
      </div>
    </>
  );
}
