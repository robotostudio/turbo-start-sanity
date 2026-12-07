import type { QueryBlogIndexPageResult } from "@workspace/sanity/types";
import type { ReactNode, JSX } from "react";

import { BlogHeader } from "@/components/blog-card";
import { BlogCategoryFilter } from "@/components/blog-category-filter";
import { FeaturedBlogList, PagedBlogList } from "@/components/blog-list";
import { BlogSearchLayout } from "@/components/blog-search-layout";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { MAIN_CONTENT_ID } from "@/components/skip-link";
import type { Blog } from "@/types";
import type { PaginationMetadata } from "@/utils";

interface BlogPageContentProps {
  indexPageData: NonNullable<QueryBlogIndexPageResult>;
  blogs: Blog[];
  // Already excluded from `blogs` by the query, so the two never overlap.
  featuredBlogs: Blog[];
  paginationMetadata: PaginationMetadata;
  activeCategory: string;
  searchQuery: string;
  searchResults: Blog[];
  children?: ReactNode;
}

export function BlogPageContent({
  indexPageData,
  blogs,
  featuredBlogs,
  paginationMetadata,
  activeCategory,
  searchQuery,
  searchResults,
  children,
}: BlogPageContentProps): JSX.Element {
  const { title, description } = indexPageData;

  const showFeatured = paginationMetadata.currentPage === 1 && !activeCategory;

  return (
    <main className="scroll-mt-16 bg-background" id={MAIN_CONTENT_ID}>
      <Breadcrumbs crumbs={[{ label: "Home", href: "/" }, { label: "Blog" }]} />
      <div className="container mt-8 mb-16 md:my-16">
        <BlogHeader description={description} title={title} />

        <BlogSearchLayout
          categoryFilter={
            <BlogCategoryFilter
              activeCategory={activeCategory}
              searchQuery={searchQuery}
            />
          }
          featured={
            featuredBlogs.length > 0 ? (
              <FeaturedBlogList blogs={featuredBlogs} />
            ) : null
          }
          activeCategory={activeCategory}
          searchQuery={searchQuery}
          showFeatured={showFeatured}
          searchResults={searchResults}
          list={
            <PagedBlogList
              activeCategory={activeCategory}
              blogs={blogs}
              paginationMetadata={paginationMetadata}
            />
          }
        />
      </div>

      {children}
    </main>
  );
}
