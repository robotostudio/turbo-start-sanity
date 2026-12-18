import type { FieldDefinition } from "sanity";
import { ConcreteRuleClass } from "sanity/_dangerously_use_private_internals_that_do_not_follow_semver/lazy";
import { describe, expect, it } from "vitest";

import { ogFields } from "@/utils/og-fields";
import { seoFields } from "@/utils/seo-fields";

// A rule's constraints live in `_rules`. `rule.warning("...")` alone sets a
// level with nothing to check, so Studio never shows it.
function rulesFor(field: FieldDefinition | undefined) {
  const validation = field?.validation;

  if (typeof validation !== "function") {
    return [];
  }

  return [validation(new ConcreteRuleClass())]
    .flat()
    .filter((rule) => rule instanceof ConcreteRuleClass);
}

const overrideFields = [...seoFields, ...ogFields].filter(({ name }) =>
  ["seoTitle", "seoDescription", "ogTitle", "ogDescription"].includes(name),
);

describe("the SEO and Open Graph override fields", () => {
  it.each(overrideFields.map((field) => [field.name, field] as const))(
    "%s has no rule that can never fire",
    (_name, field) => {
      for (const rule of rulesFor(field)) {
        // oxlint-disable-next-line typescript/no-deprecated -- Sanity keeps a rule's constraints only in `_rules`, which this test checks
        expect(rule._rules.length).toBeGreaterThan(0);
      }
    },
  );

  it.each(["seoDescription", "ogDescription"])(
    "%s keeps its 160 character warning",
    (name) => {
      const field = overrideFields.find((f) => f.name === name);

      expect(field).toBeDefined();

      const rules = rulesFor(field);

      expect(rules).toContainEqual(
        expect.objectContaining({
          _level: "warning",
          _rules: [expect.objectContaining({ flag: "max", constraint: 160 })],
        }),
      );
    },
  );
});
