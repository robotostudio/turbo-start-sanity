import { SanityIcon } from "@workspace/sanity-blocks/internal/sanity-icon";
import { iconNames } from "lucide-react/dynamic";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";

// Lives here, not in sanity-blocks, because that package's Vitest aliases
// lucide-react to stubs: only real lucide shows what the server sends.
describe("SanityIcon server render", () => {
  test("emits the named icon's svg, not the fallback", () => {
    const html = renderToStaticMarkup(<SanityIcon icon="boxes" />);

    expect(html).toContain("<svg");
    expect(html).toContain("lucide-boxes");
    expect(html).not.toContain("lucide-triangle-alert");
  });

  test("resolves a renamed icon through its alias", () => {
    const html = renderToStaticMarkup(<SanityIcon icon="alarm-check" />);

    expect(html).toContain("lucide-alarm-clock-check");
  });

  test("resolves every name the Studio picker can store", () => {
    // Lucide puts an icon's name and all its aliases in the svg's class.
    const unresolved = iconNames.filter(
      (name) =>
        !renderToStaticMarkup(<SanityIcon icon={name} />).includes(
          `lucide-${name}`
        )
    );

    expect(unresolved).toEqual([]);
  });

  test("ignores stega characters a draft preview adds", () => {
    const stega = "​‌​‌";
    const html = renderToStaticMarkup(<SanityIcon icon={`boxes${stega}`} />);

    expect(html).toContain("lucide-boxes");
  });

  test("renders the warning icon for an unknown name", () => {
    const html = renderToStaticMarkup(<SanityIcon icon="not-a-real-icon" />);

    expect(html).toContain("lucide-triangle-alert");
  });

  test("renders nothing for an empty name", () => {
    expect(renderToStaticMarkup(<SanityIcon icon="" />)).toBe("");
  });
});
