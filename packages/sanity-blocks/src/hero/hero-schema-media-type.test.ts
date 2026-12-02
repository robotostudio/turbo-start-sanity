import { heroVideoField } from "@workspace/sanity-blocks/hero/hero.schema";
import type { HeroVariantValue } from "@workspace/sanity-blocks/hero/hero.schema";
import { mediaTypeOf } from "@workspace/sanity-blocks/hero/media-type";
import { describe, expect, it } from "vitest";

/** The Rule methods the hero's validation calls. */
interface StubRule {
  required: () => StubRule;
  custom: (check: (value?: HeroVariantValue) => true | string) => StubRule;
  warning: () => StubRule;
}

/** The parts of a schema field this test calls. */
interface FieldLike {
  name: string;
  hidden?: (context: { parent?: HeroVariantValue }) => boolean;
  validation?: (rule: StubRule) => StubRule;
}

interface VariantField {
  fields: FieldLike[];
  validation?: FieldLike["validation"];
}

/** What a `validation` callback did to the stub Rule. */
interface ValidationSeen {
  required: boolean;
  result: true | string;
}

// oxlint-disable-next-line typescript/no-unsafe-type-assertion, roboto/no-chained-type-assertions -- SAFETY: the first field is the light variant object, and its callbacks read only what FieldLike and StubRule name; Sanity's Rule type has no stub.
const variantField = heroVideoField.fields[0] as unknown as VariantField;

const fieldsOf = variantField.fields;

const field = (name: string) => {
  const found = fieldsOf.find((f) => f.name === name);

  if (!found) {
    throw new Error(`no field ${name}`);
  }

  return found;
};

/** Runs a `validation` callback against a stub Rule and returns what it saw. */
function runValidation(
  validation: FieldLike["validation"],
  value?: HeroVariantValue,
): ValidationSeen {
  const seen: ValidationSeen = { required: false, result: true };

  const rule: StubRule = {
    required: () => {
      seen.required = true;

      return rule;
    },
    custom: (check) => {
      seen.result = check(value);

      return rule;
    },
    warning: () => rule,
  };

  validation?.(rule);

  return seen;
}

// What the Studio holds: a raw reference, never the resolved playback id.
const STUDIO_MUX = {
  asset: { _type: "reference", _ref: "mux-asset-1" },
};

const STUDIO_FILE = {
  _type: "file",
  asset: { _type: "reference", _ref: "file-webm-1" },
};

// What the renderer reads after `muxVideoFields` resolves the same reference.
const RENDERED_MUX = {
  playbackId: "abc123",
  status: "ready",
  policy: "public",
  aspectRatio: "16:9",
};

const CASES = [
  { name: "mux only", hasMux: true, hasFiles: false },
  { name: "files only", hasMux: false, hasFiles: true },
  { name: "both", hasMux: true, hasFiles: true },
  { name: "none", hasMux: false, hasFiles: false },
];

// Heroes authored before the toggle have no `mediaType`. Blank means "infer
// from what is there", so the Studio must show the set the site renders, and
// must not flag the variant as a mistake or block publishing.
describe.each(CASES)("blank mediaType, $name", ({ hasMux, hasFiles }) => {
  const studio: HeroVariantValue = {
    ...(hasMux && { mux: STUDIO_MUX }),
    ...(hasFiles && { webm: STUDIO_FILE, hevc: STUDIO_FILE }),
  };

  const rendered = mediaTypeOf(hasMux ? { mux: RENDERED_MUX } : {});
  const showsMux = rendered === "mux";

  it("the Studio shows the field set the site renders", () => {
    expect(field("mux").hidden?.({ parent: studio })).toBe(!showsMux);

    for (const name of ["webm", "hevc", "mobileWebm"]) {
      expect(field(name).hidden?.({ parent: studio })).toBe(showsMux);
    }
  });

  it("the variant passes validation", () => {
    expect(runValidation(variantField.validation, studio).result).toBe(true);
    expect(runValidation(field("mediaType").validation).required).toBe(false);
  });
});

// An explicit value wins over inference, so content on the other path is the
// one mistake the variant check flags.
describe("explicit mediaType", () => {
  it("mux with only uploaded files warns to set Mux content", () => {
    const studio: HeroVariantValue = {
      mediaType: "mux",
      webm: STUDIO_FILE,
      hevc: STUDIO_FILE,
    };

    expect(runValidation(variantField.validation, studio).result).toMatch(
      /^Set to Mux/u,
    );
  });

  it("sanity with only a Mux video warns to set Sanity content", () => {
    const studio: HeroVariantValue = { mediaType: "sanity", mux: STUDIO_MUX };

    expect(runValidation(variantField.validation, studio).result).toMatch(
      /^Set to Sanity/u,
    );
  });
});
