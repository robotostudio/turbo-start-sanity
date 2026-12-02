import type { QueryBlogIndexPageResult } from "@workspace/sanity/types";
import type { ReactNode, JSX } from "react";

import { BlogHeader, FeaturedBlogCard } from "@/components/blog-card";
import { BlogCategoryFilter } from "@/components/blog-category-filter";
import { BlogList } from "@/components/blog-list";
import { BlogPagination } from "@/components/blog-pagination";
import { BlogSearchLayout } from "@/components/blog-search-layout";
import { Breadcrumbs } from "@/components/breadcrumbs";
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

/** The grid of posts, with pagination when there is more than one page. */
function PagedBlogList({
  activeCategory,
  blogs,
  paginationMetadata,
}: Readonly<
  Pick<BlogPageContentProps, "activeCategory" | "blogs" | "paginationMetadata">
>) {
  return (
    <>
      <BlogList blogs={blogs} />
      {paginationMetadata.totalPages > 1 && (
        <BlogPagination
          category={activeCategory}
          className="mt-12"
          currentPage={paginationMetadata.currentPage}
          totalPages={paginationMetadata.totalPages}
        />
      )}
    </>
  );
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
    <main className="bg-background">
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
            featuredBlogs.length > 0
              ? featuredBlogs.map((blog) => (
                  <FeaturedBlogCard blog={blog} key={blog._id} />
                ))
              : null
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
