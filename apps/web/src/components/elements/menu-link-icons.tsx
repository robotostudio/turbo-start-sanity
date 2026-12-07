import { SanityIcon } from "@workspace/sanity-blocks/internal/sanity-icon";

import { menuLinkIconKey } from "@/lib/menu-link-icon-key";
import type { MenuLinkIcons, NavigationData } from "@/types";

/**
 * Renders each menu link's icon on the server, so the client mobile menu
 * receives finished svgs instead of loading the icon set itself.
 */
export function menuLinkIcons(
  navbarData: NavigationData["navbarData"],
): MenuLinkIcons {
  const icons: MenuLinkIcons = {};

  for (const column of navbarData?.columns ?? []) {
    if (column.type !== "column") {
      continue;
    }

    // oxlint-disable-next-line typescript/no-unnecessary-condition -- a draft column with no links yet projects `links` as null; the type is non-null only from `Rule.required()`
    for (const link of column.links ?? []) {
      if (link.icon) {
        icons[menuLinkIconKey(column._key, link._key)] = (
          <SanityIcon
            className="mt-0.5 size-4 shrink-0 text-muted-foreground"
            icon={link.icon}
          />
        );
      }
    }
  }

  return icons;
}
