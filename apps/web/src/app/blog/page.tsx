import { getDynamicFetchOptions } from "@workspace/sanity/live";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { JSX } from "react";
import { Suspense } from "react";

import { BlogPageContent } from "@/components/blog-page-content";
import { PageBuilderJsonLd } from "@/components/page-builder-json-ld";
import { PageBuilder } from "@/components/pagebuilder";
import { fetchBlogIndexPage } from "@/lib/blog-index";
import type { BlogIndexPageData } from "@/lib/blog-index";
import { searchBlogs } from "@/lib/blog-search";
import { parseBlogSearchParam } from "@/lib/blog-search-query";
import { seoFromDocument } from "@/lib/seo";
import type { Blog } from "@/types";
import { calculateBlogPaginationMetadata, parseBlogPageParam } from "@/utils";

type BlogPageProps = Readonly<{
  searchParams: Promise<{
    page?: string;
    category?: string;
    q?: string | string[];
  }>;
}>;

export async function generateMetadata({
  searchParams,
}: BlogPageProps): Promise<Metadata> {
  const [{ page, category, q }, { perspective }] = await Promise.all([
    searchParams,
    getDynamicFetchOptions(),
  ]);

  const currentPage = parseBlogPageParam(page);

  if (!currentPage) {
    notFound();
  }

  const data = await fetchBlogIndexPage({
    currentPage,
    category: category || "",
    perspective,
    stega: false,
  });

  // No index document is a 404, matching the view's behavior.
  if (!data) {
    notFound();
  }

  // Soft 404 only: the prerendered shell has already committed a 200 by the
  // time this runs. `proxy.ts` sends the real 404 status for a dead `?page=`.
  // `totalPages` floors at 1, so page 1 of an empty blog or category survives.
  const { totalPages } = calculateBlogPaginationMetadata(
    data.total,
    currentPage,
  );

  if (currentPage > totalPages) {
    notFound();
  }

  const metadata = await seoFromDocument(data, { slug: "/blog" });

  // Any `?q=` (a string, or an array when repeated) is a search URL.
  if ((q?.length ?? 0) > 0 && metadata.robots === "index, follow") {
    metadata.robots = "noindex, follow";
  }

  return metadata;
}

export default function BlogIndexPage({
  searchParams,
}: BlogPageProps): JSX.Element {
  // Deliberately unkeyed: a key would remount the boundary and repaint the
  // fallback on every pagination click; unkeyed, the previous posts stay on
  // screen until the new page resolves, so the fallback only paints on a
  // fresh load.
  return (
    <Suspense fallback={<BlogIndexShell />}>
      <BlogIndexView searchParams={searchParams} />
    </Suspense>
  );
}

// The shell is prebuilt for /blog, so it can't know the URL. This runs before
// first paint and hides its featured posts and list on category, search and
// page URLs until the real page arrives.
const HIDE_SHELL_FEATURED = `(function () {
  var params = new URLSearchParams(location.search);
  var page = params.get("page");
  if (params.get("category") || params.get("q") || (page && page !== "1")) {
    document.currentScript.closest("[data-blog-shell]").dataset.filtered = "";
  }
})();`;

/**
 * The static shell: real published page-1 content, no loading state. A deep
 * link like `?page=2` shows page 1 until the right page resolves.
 */
async function BlogIndexShell() {
  const data = await fetchBlogIndexPage({
    currentPage: 1,
    category: "",
    perspective: "published",
    stega: false,
  });

  if (!data) {
    return null;
  }

  return (
    <div data-blog-shell="">
      <div
        // oxlint-disable-next-line react/no-danger -- a constant string, no input in it; it must run inline while the HTML parses, before first paint, and React never runs a <script> it renders
        dangerouslySetInnerHTML={{
          __html: `<script>${HIDE_SHELL_FEATURED}</script>`,
        }}
      />
      <BlogIndexBody
        activeCategory=""
        currentPage={1}
        data={data}
        featuredBlogs={data.featuredBlogs}
        searchQuery=""
        searchResults={[]}
      />
    </div>
  );
}

async function BlogIndexView({ searchParams }: BlogPageProps) {
  const [{ page, category, q }, { perspective, stega }] = await Promise.all([
    searchParams,
    getDynamicFetchOptions(),
  ]);

  const currentPage = parseBlogPageParam(page);

  if (!currentPage) {
    notFound();
  }

  const activeCategory = category || "";
  const searchQuery = parseBlogSearchParam(q);

  const [data, allPostsPage, searchResults] = await Promise.all([
    fetchBlogIndexPage({
      currentPage,
      category: activeCategory,
      perspective,
      stega,
    }),
    fetchBlogIndexPage({ currentPage: 1, category: "", perspective, stega }),
    searchQuery ? searchBlogs(searchQuery, activeCategory, perspective) : [],
  ]);

  if (!data) {
    notFound();
  }

  // Past the last page is a dead URL, not an empty list. `proxy.ts` sends the
  // real 404 status; this covers what it lets through (drafts, a failed count).
  const { totalPages } = calculateBlogPaginationMetadata(
    data.total,
    currentPage,
  );

  if (currentPage > totalPages) {
    notFound();
  }

  return (
    <BlogIndexBody
      activeCategory={activeCategory}
      currentPage={currentPage}
      data={data}
      featuredBlogs={allPostsPage?.featuredBlogs ?? []}
      searchQuery={searchQuery}
      searchResults={searchResults}
    />
  );
}

function BlogIndexBody({
  data,
  activeCategory,
  currentPage,
  featuredBlogs,
  searchQuery,
  searchResults,
}: Readonly<{
  data: BlogIndexPageData;
  activeCategory: string;
  currentPage: number;
  featuredBlogs: Blog[];
  searchQuery: string;
  searchResults: Blog[];
}>) {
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
