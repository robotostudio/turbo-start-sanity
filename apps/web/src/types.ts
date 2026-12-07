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

export interface NavigationData {
  navbarData: QueryNavbarDataResult;
  settingsData: NavbarSettings | null;
}

export type NavColumn = Get<QueryNavbarDataResult, "columns", number>;

/** Menu link icons rendered on the server, keyed by `menuLinkIconKey`. */
export type MenuLinkIcons = Record<string, ReactNode>;

export interface MenuLinkProps {
  name: string;
  href?: string | null;
  description?: string;
  icon?: ReactNode;
  onClick?: () => void;
}
