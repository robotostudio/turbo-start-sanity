import { describe, expect, it } from "vitest";

import type { PageBuilderBlock } from "@/types";

import { pageHeadingText } from "./page-heading";

/** The fields `pageHeadingText` reads from a block. */
interface HeadingFields {
  _type: string;
  title?: string | null;
}

function block(fields: HeadingFields) {
  // SAFETY: pageHeadingText reads only `_type` and `title`.
  // oxlint-disable-next-line roboto/no-chained-type-assertions, typescript/no-unsafe-type-assertion -- a partial block: pageHeadingText reads only `_type` and `title`
  return { _key: "k", ...fields } as unknown as PageBuilderBlock;
}

describe(pageHeadingText, () => {
  it("gives the page title when the first block is not a hero", () => {
    const pageBuilder = [block({ _type: "cta", title: "Get started" })];

    expect(pageHeadingText("About", pageBuilder)).toBe("About");
  });

  it.each(["hero", "heroSplit"])(
    "leaves the h1 to a leading %s with a title",
    (type) => {
      const pageBuilder = [block({ _type: type, title: "Welcome" })];

      expect(pageHeadingText("About", pageBuilder)).toBeNull();
    },
  );

  it("gives the page title when a hero comes later", () => {
    const pageBuilder = [
      block({ _type: "cta", title: "Get started" }),
      block({ _type: "hero", title: "Welcome" }),
    ];

    expect(pageHeadingText("About", pageBuilder)).toBe("About");
  });

  it("gives the page title when the leading hero has no title", () => {
    const pageBuilder = [block({ _type: "hero", title: null })];

    expect(pageHeadingText("About", pageBuilder)).toBe("About");
  });

  it("gives the page title when the leading split hero has no title", () => {
    const pageBuilder = [block({ _type: "heroSplit", title: "" })];

    expect(pageHeadingText("About", pageBuilder)).toBe("About");
  });

  it("gives the page title for an empty page builder", () => {
    expect(pageHeadingText("About", [])).toBe("About");
  });

  it.each([null, ""])("gives nothing for the page title %j", (title) => {
    expect(pageHeadingText(title, [block({ _type: "cta" })])).toBeNull();
  });
});
