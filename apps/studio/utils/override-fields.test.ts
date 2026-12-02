import { ConcreteRuleClass } from "sanity";
import type { FieldDefinition, Rule } from "sanity";
import { describe, expect, it } from "vitest";

import { ogFields } from "@/utils/og-fields";
import { seoFields } from "@/utils/seo-fields";

// A rule's constraints live in `_rules`. `rule.warning("...")` alone sets a
// level with nothing to check, so Studio never shows it.
type RuleWithConstraints = Rule & { _level?: string; _rules: unknown[] };

function rulesFor(field: FieldDefinition) {
  const { validation } = field as { validation?: unknown };

  if (typeof validation !== "function") {
    return [];
  }

  const result = validation(new ConcreteRuleClass());

  return (Array.isArray(result) ? result : [result]) as RuleWithConstraints[];
}

const overrideFields = [...seoFields, ...ogFields].filter(({ name }) =>
  ["seoTitle", "seoDescription", "ogTitle", "ogDescription"].includes(name),
);

describe("sEO and Open Graph override fields", () => {
  it.each(overrideFields.map((field) => [field.name, field] as const))(
    "%s has no rule that can never fire",
    (_name, field) => {
      for (const rule of rulesFor(field)) {
        expect(rule._rules.length).toBeGreaterThan(0);
      }
    },
  );

  it.each(["seoDescription", "ogDescription"])(
    "%s keeps its 160 character warning",
    (name) => {
      const field = overrideFields.find((f) => f.name === name);

      expect(field).toBeDefined();

      const rules = rulesFor(field as FieldDefinition);

      expect(rules).toContainEqual(
        expect.objectContaining({
          _level: "warning",
          _rules: [expect.objectContaining({ flag: "max", constraint: 160 })],
        }),
      );
    },
  );
});
