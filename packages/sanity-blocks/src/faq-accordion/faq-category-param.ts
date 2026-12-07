// The query parameter that holds the open FAQ category, so a filtered FAQ can
// be linked to and survives a reload or a trip back through history. One per
// page: a second FAQ block reads and writes the same parameter.
const FAQ_CATEGORY_PARAM = "faq";

/** A category title as it appears in the URL: "Billing & plans" is
 * "billing-plans". Only ASCII letters and digits survive, so Presentation's
 * invisible stega characters never reach the link. */
export function faqCategorySlug(title: string | null | undefined): string {
  // oxlint-disable-next-line roboto/no-hand-rolled-slug -- ASCII-only on purpose: slugify would spell `&` as "and" and keep other scripts, changing every shared link, and stega must never reach the URL.
  return (title || "")
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/gu, "-")
    .replaceAll(/^-|-$/gu, "");
}

export interface FaqCategoryRef {
  _key?: string | null;
  title?: string | null;
}

/** Each category's value in the URL: its slug, or its `_key` when the slug is
 * empty (a title with no ASCII letter or digit) or an earlier category already
 * has it, so every tab can be linked to. */
function faqCategoryParams(categories: readonly FaqCategoryRef[]): string[] {
  const taken = new Set<string>();

  return categories.map((category) => {
    const slug = faqCategorySlug(category.title);
    const value = slug && !taken.has(slug) ? slug : category._key || "";
    taken.add(value);

    return value;
  });
}

/** The index of the category the URL names, or 0 (the first) when it names
 * none of them. */
export function faqCategoryIndexFromSearch(
  search: string,
  categories: readonly FaqCategoryRef[],
): number {
  const value = new URLSearchParams(search).get(FAQ_CATEGORY_PARAM);

  if (!value) {
    return 0;
  }

  return Math.max(faqCategoryParams(categories).indexOf(value), 0);
}

/** The query string with the category set, or removed for the first one,
 * which is the default. Other parameters are kept. */
export function searchWithFaqCategory(
  search: string,
  categories: readonly FaqCategoryRef[],
  index: number,
): string {
  const params = new URLSearchParams(search);
  const value = index > 0 ? faqCategoryParams(categories)[index] : "";

  if (value) {
    params.set(FAQ_CATEGORY_PARAM, value);
  } else {
    params.delete(FAQ_CATEGORY_PARAM);
  }

  const query = params.toString();

  return query ? `?${query}` : "";
}
