import { definePortableTextField } from "@workspace/sanity-blocks/internal/sanity-rich-text";

interface FieldLike {
  name: string;
  validation?: (rule: unknown) => unknown;
}

const imageMember = (
  definePortableTextField(["image"]) as unknown as {
    of: { fields: FieldLike[] }[];
  }
).of[0];

const altField = imageMember?.fields.find((f) => f.name === "alt");

/** Runs the alt field's `validation` against a stub Rule for one parent. */
function validateAlt(value: string | undefined, parent: object) {
  let result: unknown = true;
  const rule = {
    custom: (check: (v: unknown, context: { parent: object }) => unknown) => {
      result = check(value, { parent });
      return rule;
    },
  };
  altField?.validation?.(rule);
  return result;
}

const ASSET = { _type: "reference", _ref: "image-abc-10x10-png" };

describe("rich-text inline image alt", () => {
  test("is required once an image is set", () => {
    expect(validateAlt(undefined, { asset: ASSET })).toEqual(
      expect.any(String)
    );
    expect(validateAlt("   ", { asset: ASSET })).toEqual(expect.any(String));
  });

  test("is not required when the image is marked decorative", () => {
    expect(validateAlt(undefined, { asset: ASSET, decorative: true })).toBe(
      true
    );
  });

  test("passes with alt text, or with no image yet", () => {
    expect(validateAlt("A bar chart of Q1 sales", { asset: ASSET })).toBe(true);
    expect(validateAlt(undefined, {})).toBe(true);
  });

  test("offers a decorative toggle", () => {
    const decorative = imageMember?.fields.find((f) => f.name === "decorative");
    expect(decorative).toMatchObject({ type: "boolean" });
  });
});
