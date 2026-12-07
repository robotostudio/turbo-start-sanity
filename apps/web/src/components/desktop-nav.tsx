import {
  sanitizeHref,
  withSafeHrefs,
} from "@workspace/sanity-blocks/internal/safe-href";
import { cn } from "@workspace/tailwind-config/utils";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@workspace/ui/components/navigation-menu";
import type { JSX } from "react";

import { NavLink } from "@/components/elements/nav-link";
import type { NavColumn } from "@/types";

// Focus-visible mirrors the `hover-surface` wash so keyboard and pointer land
// on the same colour. The `data-nav-on` overrides win over both, keeping the
// translucent treatment where the bar sits on a fixed-ground section.
const NAV_LINK_CLASS =
  "hover-surface h-auto rounded-full bg-transparent px-3 py-2 font-light font-mono text-foreground text-sm uppercase tracking-normal outline-none focus-visible:bg-zinc-100 focus-visible:[outline:2px_dotted_currentColor]! focus-visible:outline-offset-2! dark:focus-visible:bg-zinc-900 data-[nav-on=dark]:text-white data-[nav-on=dark]:hover:bg-white/15 data-[nav-on=dark]:focus-visible:bg-white/15 data-[nav-on=light]:text-zinc-900 data-[nav-on=light]:hover:bg-zinc-900/10 data-[nav-on=light]:focus-visible:bg-zinc-900/10";

const TRIGGER_CLASS = cn(
  NAV_LINK_CLASS,
  "data-popup-open:bg-zinc-100 data-[nav-on=dark]:data-popup-open:bg-white/15 data-[nav-on=light]:data-popup-open:bg-zinc-900/10 dark:data-popup-open:bg-zinc-900",
);

/** One dropdown column: its trigger, and its links with descriptions. */
function NavColumnMenu({
  column,
}: Readonly<{ column: Extract<NavColumn, { type: "column" }> }>) {
  const links = withSafeHrefs(column.links);

  if (links.length === 0) {
    return null;
  }

  return (
    <NavigationMenuItem>
      <NavigationMenuTrigger className={TRIGGER_CLASS} data-nav-adaptive="">
        {column.title}
      </NavigationMenuTrigger>
      <NavigationMenuContent>
        <ul className="flex w-max max-w-sm flex-col gap-1 p-2">
          {links.map((link) => (
            <li key={link._key}>
              <NavigationMenuLink
                className="group focus-ring-inset flex flex-col gap-0.5 rounded-none hover-surface px-3 py-2.5"
                closeOnClick
                render={<NavLink href={link.href} />}
              >
                <span className="font-mono text-sm font-light tracking-normal text-foreground uppercase">
                  {link.name}
                </span>
                {link.description ? (
                  <span className="line-clamp-2 text-sm text-muted-foreground">
                    {link.description}
                  </span>
                ) : null}
              </NavigationMenuLink>
            </li>
          ))}
        </ul>
      </NavigationMenuContent>
    </NavigationMenuItem>
  );
}

/** The desktop menu: a dropdown per column, a plain link per link. */
export function DesktopNav({
  columns,
}: Readonly<{ columns: NavColumn[] | null | undefined }>): JSX.Element {
  return (
    <NavigationMenu
      aria-label="Main"
      className="hidden lg:flex"
      closeDelay={150}
      viewport
    >
      <NavigationMenuList className="gap-8">
        {columns?.map((column) => {
          if (column.type === "column") {
            return <NavColumnMenu column={column} key={column._key} />;
          }

          const href = sanitizeHref(column.href);

          if (!href) {
            return null;
          }

          return (
            <NavigationMenuItem key={column._key}>
              <NavigationMenuLink
                data-nav-adaptive=""
                className={cn("flex items-center", NAV_LINK_CLASS)}
                render={<NavLink href={href} />}
              >
                {column.name}
              </NavigationMenuLink>
            </NavigationMenuItem>
          );
        })}
      </NavigationMenuList>
    </NavigationMenu>
  );
}
