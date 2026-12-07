import { expect, test } from "vitest";

import {
  faqCategoryIndexFromSearch,
  faqCategorySlug,
  searchWithFaqCategory,
} from "./faq-category-param";

const titles = [
  { _key: "a", title: "General" },
  { _key: "b", title: "Billing & plans" },
  { _key: "c", title: "Self-hosting" },
];

test("faqCategorySlug makes a title URL-safe", () => {
  expect(faqCategorySlug("Billing & plans")).toBe("billing-plans");
  expect(faqCategorySlug("  Self-hosting ")).toBe("self-hosting");
  expect(faqCategorySlug(null)).toBe("");
});

test("a deep link opens the category it names", () => {
  expect(faqCategoryIndexFromSearch("?faq=billing-plans", titles)).toBe(1);
  expect(faqCategoryIndexFromSearch("?q=x&faq=self-hosting", titles)).toBe(2);
});

test("an unknown or missing category falls back to the first", () => {
  expect(faqCategoryIndexFromSearch("?faq=gone", titles)).toBe(0);
  expect(faqCategoryIndexFromSearch("", titles)).toBe(0);
});

test("choosing a category writes it to the URL and keeps other params", () => {
  expect(searchWithFaqCategory("?utm=a", titles, 1)).toBe(
    "?utm=a&faq=billing-plans",
  );
});

test("the first category is the default, so it clears the param", () => {
  expect(searchWithFaqCategory("?faq=billing-plans", titles, 0)).toBe("");
  expect(searchWithFaqCategory("?utm=a&faq=self-hosting", titles, 0)).toBe(
    "?utm=a",
  );
});

test("a choice survives the round trip through the URL", () => {
  for (const index of [0, 1, 2]) {
    const search = searchWithFaqCategory("", titles, index);

    expect(faqCategoryIndexFromSearch(search, titles)).toBe(index);
  }
});

test("a category with an empty or shared slug is linked by its _key", () => {
  const categories = [
    { _key: "a", title: "General" },
    { _key: "b", title: "Préférences" },
    { _key: "c", title: "常见问题" },
    { _key: "d", title: "General!" },
  ];

  expect(searchWithFaqCategory("", categories, 2)).toBe("?faq=c");
  expect(searchWithFaqCategory("", categories, 3)).toBe("?faq=d");

  for (const index of [0, 1, 2, 3]) {
    const search = searchWithFaqCategory("", categories, index);

    expect(faqCategoryIndexFromSearch(search, categories)).toBe(index);
  }
});
