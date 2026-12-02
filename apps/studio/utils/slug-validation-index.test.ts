import { describe, expect, it } from "vitest";

import {
  createSlugErrorValidator,
  getDocumentTypeConfig,
} from "@/utils/slug-validation";

const validatePage = createSlugErrorValidator(getDocumentTypeConfig("page"));

describe("page slug /index", () => {
  it("refuses /index, which collides with the home page's /index.md", () => {
    expect(validatePage({ current: "/index" })).toBe(
      'Pages cannot use "/index" - reserved for the home page\'s Markdown URL (/index.md)'
    );
  });

  it.each(["/indexing", "/index/about", "/about/index"])(
    "accepts %s, which /index.md does not claim",
    (current) => {
      expect(validatePage({ current })).toBe(true);
    }
  );
});
