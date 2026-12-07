import { definePortableTextField } from "@workspace/sanity-blocks/internal/sanity-rich-text";
import { describe, expect, it } from "vitest";

const ASSET = { _type: "reference", _ref: "image-abc-10x10-png" };

interface AltParent {
  asset?: typeof ASSET;
  decorative?: boolean;
}

type AltCheck = (
  value: string | undefined,
  context: { parent: AltParent },
) => string | true;

interface StubRule {
  custom: (check: AltCheck) => StubRule;
}

interface FieldLike {
  name: string;
  validation?: (rule: StubRule) => StubRule;
}

// SAFETY: definePortableTextField returns plain schema objects; the alt field's validation only calls `rule.custom`, which StubRule provides.
// oxlint-disable-next-line roboto/no-chained-type-assertions, typescript/no-unsafe-type-assertion -- reads the schema definition back as data; Sanity's field types do not expose `of[].fields`.
const schema = definePortableTextField(["image"]) as unknown as {
  of: { fields: FieldLike[] }[];
};

const [imageMember] = schema.of;

const altField = imageMember?.fields.find((f) => f.name === "alt");

/** Runs the alt field's `validation` against a stub Rule for one parent. */
function validateAlt(
  value: string | undefined,
  parent: AltParent,
): string | true {
  let result: string | true = true;

  const rule: StubRule = {
    custom: (check) => {
      result = check(value, { parent });

      return rule;
    },
  };

  altField?.validation?.(rule);

  return result;
}

describe("rich-text inline image alt", () => {
  it("is required once an image is set", () => {
    expect(validateAlt(undefined, { asset: ASSET })).toStrictEqual(
      expect.any(String),
    );
    expect(validateAlt("   ", { asset: ASSET })).toStrictEqual(
      expect.any(String),
    );
  });

  it("is not required when the image is marked decorative", () => {
    expect(validateAlt(undefined, { asset: ASSET, decorative: true })).toBe(
      true,
    );
  });

  it("passes with alt text, or with no image yet", () => {
    expect(validateAlt("A bar chart of Q1 sales", { asset: ASSET })).toBe(true);
    expect(validateAlt(undefined, {})).toBe(true);
  });

  it("offers a decorative toggle", () => {
    const decorative = imageMember?.fields.find((f) => f.name === "decorative");

    expect(decorative).toMatchObject({ type: "boolean" });
  });
});
