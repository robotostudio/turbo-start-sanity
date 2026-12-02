import type { FilterByType, Get } from "@sanity/codegen";
import type {
  QueryBlogIndexPageResult,
  QueryBlogSlugPageDataResult,
  QueryGlobalSeoSettingsResult,
  QueryHomePageDataResult,
  QueryNavbarDataResult,
} from "@workspace/sanity/types";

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
  settingsData: QueryGlobalSeoSettingsResult;
}

export type NavColumn = Get<QueryNavbarDataResult, "columns", number>;

export type ColumnLink = Extract<
  NavColumn,
  { type: "column" }
>["links"] extends (infer T)[]
  ? T
  : never;

export interface MenuLinkProps {
  name: string;
  href: string;
  description?: string;
  icon?: string | null;
  onClick?: () => void;
}
