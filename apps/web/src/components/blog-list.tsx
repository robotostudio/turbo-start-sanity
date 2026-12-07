import type { JSX } from "react";

import { BlogCard, FeaturedBlogCard } from "@/components/blog-card";
import { BlogPagination } from "@/components/blog-pagination";
import type { Blog } from "@/types";
import type { PaginationMetadata } from "@/utils";

export interface BlogListProps {
  blogs: Blog[];
}

export function BlogList({ blogs }: Readonly<BlogListProps>): JSX.Element {
  if (blogs.length === 0) {
    return (
      <div className="border border-border py-12 text-center">
        <p className="text-muted-foreground">
          No blog posts available at the moment.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {blogs.map((blog) => (
        <BlogCard blog={blog} key={blog._id} />
      ))}
    </div>
  );
}

/** A card per featured post, newest first; only the first can be the LCP. */
export function FeaturedBlogList({
  blogs,
}: Readonly<BlogListProps>): JSX.Element {
  return (
    <>
      {blogs.map((blog, index) => (
        <FeaturedBlogCard blog={blog} key={blog._id} priority={index === 0} />
      ))}
    </>
  );
}

/** The grid of posts, with pagination when there is more than one page. */
export function PagedBlogList({
  activeCategory,
  blogs,
  paginationMetadata,
}: Readonly<{
  activeCategory: string;
  blogs: Blog[];
  paginationMetadata: PaginationMetadata;
}>): JSX.Element {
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
