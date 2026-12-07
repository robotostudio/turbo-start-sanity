import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { MenuLink } from "@/components/elements/menu-link";
import { GithubStars } from "@/components/github-stars";
import { Navbar } from "@/components/navbar";
import type { NavigationData } from "@/types";

// oxlint-disable-next-line roboto/no-module-mocking, vitest/prefer-import-in-mock -- the image and URL helpers read @workspace/env/client directly; a partial env fails the typed form
vi.mock("@workspace/env/client", () => ({ env: {} }));

const UNSAFE = "data:text/html,<script>alert(1)</script>";

function navbar(columns: unknown[]) {
  // SAFETY: the navbar reads only each column's key, type, name, title, href and links.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- partial columns: the navbar reads only key, type, name, title, href and links
  const navbarData = { columns } as NavigationData["navbarData"];

  return renderToStaticMarkup(
    <Navbar navbarData={navbarData} settingsData={null} />,
  );
}

describe("editor-supplied hrefs in the app shell", () => {
  it("drops a header link whose href is unsafe or a bare #", () => {
    const html = navbar([
      { _key: "a", type: "link", name: "Evil", href: UNSAFE },
      { _key: "b", type: "link", name: "Dead", href: "#" },
      { _key: "c", type: "link", name: "About", href: "/about" },
    ]);

    expect(html).not.toContain("data:");
    expect(html).not.toContain('href="#"');
    expect(html).not.toContain("Evil");
    expect(html).not.toContain("Dead");
    expect(html).toMatch(/<a[^>]*href="\/about"/u);
  });

  it("drops a dropdown column whose links are all unsafe", () => {
    const html = navbar([
      {
        _key: "col",
        type: "column",
        title: "Resources",
        links: [{ _key: "l", name: "Evil", href: UNSAFE }],
      },
      {
        _key: "col2",
        type: "column",
        title: "Company",
        links: [{ _key: "l2", name: "About", href: "/about" }],
      },
    ]);

    expect(html).not.toContain("Resources");
    expect(html).toContain("Company");
  });

  it("drops a mobile menu link whose href is unsafe or a bare #", () => {
    for (const href of [UNSAFE, "#"]) {
      expect(renderToStaticMarkup(<MenuLink href={href} name="x" />)).toBe("");
    }

    expect(
      renderToStaticMarkup(<MenuLink href="https://example.com" name="x" />),
    ).toMatch(/href="https:\/\/example.com"/u);
  });

  it("drops the GitHub badge when its url is unsafe", () => {
    expect(
      renderToStaticMarkup(<GithubStars gitHubUrl={UNSAFE} stars={10} />),
    ).toBe("");
    expect(
      renderToStaticMarkup(
        <GithubStars gitHubUrl="https://github.com/a/b" stars={10} />,
      ),
    ).toMatch(/href="https:\/\/github.com\/a\/b"/u);
  });
});
