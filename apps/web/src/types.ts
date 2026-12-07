import type { FilterByType, Get } from "@sanity/codegen";
import type {
  QueryBlogIndexPageResult,
  QueryBlogSlugPageDataResult,
  QueryHomePageDataResult,
  QueryNavbarDataResult,
} from "@workspace/sanity/types";
import type { ReactNode } from "react";

import type { NavbarSettings } from "@/lib/navbar-settings";

export type PageBuilderBlock = Get<
  QueryHomePageDataResult,
  "pageBuilder",
  number
>;

type PageBuilderBlockTypes = NonNullable<PageBuilderBlock>["_type"];

export type PagebuilderType<T extends PageBuilderBlockTypes> = FilterByType<
  NonNullable<PageBuilderBlock>,
  T
>;

export type SanityRichTextProps = Get<QueryBlogSlugPageDataResult, "richText">;

export type SanityRichTextBlock = FilterByType<
  NonNullable<NonNullable<SanityRichTextProps>[number]>,
  "block"
>;

export type Blog = Get<QueryBlogIndexPageResult, "blogs", number>;

export type Maybe<T> = T | null | undefined;

export type NavigationData = {
  navbarData: QueryNavbarDataResult;
  settingsData: NavbarSettings | null;
};

/** Menu link icons rendered on the server, keyed by `menuLinkIconKey`. */
export type MenuLinkIcons = Record<string, ReactNode>;

type NavColumn = Get<QueryNavbarDataResult, "columns", number>;

export type ColumnLink =
  Extract<NavColumn, { type: "column" }>["links"] extends Array<infer T>
    ? T
    : never;

export type MenuLinkProps = {
  name: string;
  href?: string | null;
  description?: string;
  icon?: ReactNode;
  onClick?: () => void;
};
