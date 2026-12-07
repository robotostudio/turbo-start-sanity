import { stegaEncodeSourceMap } from "@sanity/client/stega";
import { describe, expect, it } from "vitest";

import { hasHeadingText } from "./heading-text";

/** A title as Visual Editing serves it: the value plus invisible stega. */
function stegaEncoded(title: string): string {
  const result = stegaEncodeSourceMap(
    { title },
    {
      documents: [{ _id: "blogIndex", _type: "blogIndex" }],
      paths: ["$['title']"],
      mappings: {
        "$['title']": {
          source: { document: 0, path: 0, type: "documentValue" },
          type: "value",
        },
      },
    },
    { enabled: true, studioUrl: "https://studio.example", filter: () => true },
  );

  return result.title;
}

describe(hasHeadingText, () => {
  it("is false for a missing, empty or blank title", () => {
    expect(hasHeadingText(null)).toBe(false);
    expect(hasHeadingText(undefined)).toBe(false);
    expect(hasHeadingText("")).toBe(false);
    expect(hasHeadingText("   ")).toBe(false);
  });

  it("is false for an empty title carrying only stega characters", () => {
    const encoded = stegaEncoded("");

    expect(encoded.length).toBeGreaterThan(0);
    expect(hasHeadingText(encoded)).toBe(false);
  });

  it("is true for a real title, plain or stega-encoded", () => {
    expect(hasHeadingText("Blog")).toBe(true);
    expect(hasHeadingText(stegaEncoded("Blog"))).toBe(true);
  });
});
