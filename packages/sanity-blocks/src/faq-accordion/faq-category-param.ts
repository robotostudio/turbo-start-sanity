// The query parameter that holds the open FAQ category, so a filtered FAQ can
// be linked to and survives a reload or a trip back through history. One per
// page: a second FAQ block reads and writes the same parameter.
export const FAQ_CATEGORY_PARAM = "faq";

/** A category title as it appears in the URL: "Billing & plans" is
 * "billing-plans". Only ASCII letters and digits survive, so Presentation's
 * invisible stega characters never reach the link. */
export function faqCategorySlug(title: string | null | undefined): string {
  return (title ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** The index of the category the URL names, or 0 (the first) when it names
 * none of them. */
export function faqCategoryIndexFromSearch(
  search: string,
  titles: readonly (string | null | undefined)[]
): number {
  const slug = new URLSearchParams(search).get(FAQ_CATEGORY_PARAM);
  if (!slug) {
    return 0;
  }
  return Math.max(
    titles.findIndex((title) => faqCategorySlug(title) === slug),
    0
  );
}

/** The query string with the category set, or removed for the first one,
 * which is the default. Other parameters are kept. */
export function searchWithFaqCategory(
  search: string,
  titles: readonly (string | null | undefined)[],
  index: number
): string {
  const params = new URLSearchParams(search);
  const slug = index > 0 ? faqCategorySlug(titles[index]) : "";
  if (slug) {
    params.set(FAQ_CATEGORY_PARAM, slug);
  } else {
    params.delete(FAQ_CATEGORY_PARAM);
  }
  const query = params.toString();
  return query ? `?${query}` : "";
}
