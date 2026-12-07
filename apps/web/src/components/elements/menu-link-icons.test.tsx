import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";

import { menuLinkIcons } from "@/components/elements/menu-link-icons";
import { menuLinkIconKey } from "@/lib/menu-link-icon-key";
import type { NavigationData } from "@/types";

const link = {
  name: "Docs",
  description: null,
  openInNewTab: null,
  href: "/docs",
};

const navbarData: NavigationData["navbarData"] = {
  _id: "navbar",
  buttons: null,
  gitHubUrl: null,
  columns: [
    {
      _key: "col",
      type: "column",
      title: "Product",
      links: [
        { ...link, _key: "with-icon", icon: "boxes" },
        { ...link, _key: "no-icon", icon: null },
      ],
    },
  ],
};

test("menuLinkIcons hands the client menu finished svgs by link key", () => {
  const icons = menuLinkIcons(navbarData);

  expect(Object.keys(icons)).toStrictEqual([
    menuLinkIconKey("col", "with-icon"),
  ]);
  expect(
    renderToStaticMarkup(icons[menuLinkIconKey("col", "with-icon")]),
  ).toContain("lucide-boxes");
});

// Sanity keeps `_key` unique only within one array, so pasted or migrated
// content can repeat a link key across columns.
test("menuLinkIcons keeps both icons when two columns share a link key", () => {
  const icons = menuLinkIcons({
    _id: "navbar",
    buttons: null,
    gitHubUrl: null,
    columns: [
      {
        _key: "product",
        type: "column",
        title: "Product",
        links: [{ ...link, _key: "shared", icon: "boxes" }],
      },
      {
        _key: "company",
        type: "column",
        title: "Company",
        links: [{ ...link, _key: "shared", icon: "rocket" }],
      },
    ],
  });

  expect(
    renderToStaticMarkup(icons[menuLinkIconKey("product", "shared")]),
  ).toContain("lucide-boxes");
  expect(
    renderToStaticMarkup(icons[menuLinkIconKey("company", "shared")]),
  ).toContain("lucide-rocket");
});
