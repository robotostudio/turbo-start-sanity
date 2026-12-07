import type { JSX } from "react";

import { BlogPageContent } from "@/components/blog-page-content";
import { PageBuilderJsonLd } from "@/components/page-builder-json-ld";
import { PageBuilder } from "@/components/pagebuilder";
import type { BlogIndexPageData } from "@/lib/blog-index";
import type { Blog } from "@/types";
import { calculateBlogPaginationMetadata } from "@/utils";

export function BlogIndexBody({
  data,
  editable,
  activeCategory,
  currentPage,
  featuredBlogs,
  searchQuery,
  searchResults,
}: Readonly<{
  data: BlogIndexPageData;
  editable: boolean;
  activeCategory: string;
  currentPage: number;
  featuredBlogs: Blog[];
  searchQuery: string;
  searchResults: Blog[];
}>): JSX.Element {
  const paginationMetadata = calculateBlogPaginationMetadata(
    data.total,
    currentPage,
  );

  return (
    <>
      <PageBuilderJsonLd pageBuilder={data.pageBuilder} />
      <BlogPageContent
        activeCategory={activeCategory}
        blogs={data.blogs}
        featuredBlogs={featuredBlogs}
        indexPageData={data}
        paginationMetadata={paginationMetadata}
        searchQuery={searchQuery}
        searchResults={searchResults}
      >
        {data.pageBuilder && data.pageBuilder.length > 0 ? (
          <div className="pb-16">
            <PageBuilder
              atPageTop={false}
              editable={editable}
              id={data._id}
              pageBuilder={data.pageBuilder}
              type={data._type}
            />
          </div>
        ) : null}
      </BlogPageContent>
    </>
  );
}
