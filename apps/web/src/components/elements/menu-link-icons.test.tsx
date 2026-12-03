import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";

import { menuLinkIcons } from "@/components/elements/menu-link-icons";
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

  expect(Object.keys(icons)).toEqual(["with-icon"]);
  expect(renderToStaticMarkup(icons["with-icon"])).toContain("lucide-boxes");
});
