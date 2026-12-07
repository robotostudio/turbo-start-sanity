"use client";

import {
  sanitizeHref,
  withSafeHrefs,
} from "@workspace/sanity-blocks/internal/safe-href";
import {
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@workspace/ui/components/accordion";
import type { JSX } from "react";

import { MenuLink } from "@/components/elements/menu-link";
import { NavLink } from "@/components/elements/nav-link";
import { menuLinkIconKey } from "@/lib/menu-link-icon-key";
import type { MenuLinkIcons, NavColumn } from "@/types";

/** One navbar column: a plain link, or an accordion of its links. */
export function MenuColumn({
  column,
  menuIcons,
  onNavigate,
}: Readonly<{
  column: NavColumn;
  menuIcons?: MenuLinkIcons;
  onNavigate: () => void;
}>): JSX.Element | null {
  if (column.type === "link") {
    const href = sanitizeHref(column.href);

    if (!href) {
      return null;
    }

    return (
      <NavLink
        className="focus-ring-inset -mx-3 flex items-center rounded-none hover-surface px-3 py-3 font-mono text-sm font-light tracking-normal text-foreground uppercase"
        href={href}
        onClick={onNavigate}
      >
        {column.name}
      </NavLink>
    );
  }

  const links = withSafeHrefs(column.links);

  if (links.length === 0) {
    return null;
  }

  return (
    <AccordionItem className="border-b-0" value={column._key}>
      <AccordionTrigger className="focus-ring-inset -mx-3 rounded-none hover-surface px-3 py-3 font-mono text-sm font-light tracking-normal text-foreground uppercase hover:no-underline">
        {column.title}
      </AccordionTrigger>
      <AccordionContent>
        <div className="ml-1 grid gap-1 border-l-2 border-border pl-4">
          {links.map((link) => (
            <MenuLink
              description={link.description || ""}
              href={link.href}
              icon={menuIcons?.[menuLinkIconKey(column._key, link._key)]}
              key={link._key}
              name={link.name || ""}
              onClick={onNavigate}
            />
          ))}
        </div>
      </AccordionContent>
    </AccordionItem>
  );
}
