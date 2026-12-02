"use client";

import { SanityButtons } from "@workspace/sanity-blocks/internal/sanity-buttons";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@workspace/ui/components/accordion";
import {
  DrawerClose,
  DrawerContent,
  DrawerTitle,
} from "@workspace/ui/components/base-drawer";
import { Button } from "@workspace/ui/components/button";
import { X } from "lucide-react";
import type { JSX } from "react";

import { MenuLink } from "@/components/elements/menu-link";
import { NavLink } from "@/components/elements/nav-link";
import { Logo } from "@/components/logo";
import type { ColumnLink, NavColumn, NavigationData } from "@/types";

/** The drawer's top bar: the logo and the close button. */
function MenuHeader({
  settingsData,
}: Readonly<Pick<NavigationData, "settingsData">>) {
  const { siteTitle, logos } = settingsData || {};

  return (
    <div className="flex flex-row items-center justify-between border-b px-6 py-2.5">
      <DrawerTitle className="sr-only">{siteTitle || "Menu"}</DrawerTitle>
      <div className="flex items-center [&_img]:h-5 [&_img]:w-auto [&_img]:rounded-none">
        <Logo
          alt={siteTitle || "Turbo Start Sanity"}
          image={logos?.logo}
          imageDark={logos?.logoDark}
        />
      </div>
      <DrawerClose
        render={
          <Button
            className="-mr-3 rounded-none focus-visible:outline-offset-0!"
            size="icon"
            variant="ghost"
          >
            <X className="size-4" />
            <span className="sr-only">Close</span>
          </Button>
        }
      />
    </div>
  );
}

/** One navbar column: a plain link, or an accordion of its links. */
function MenuColumn({
  column,
  onNavigate,
}: Readonly<{ column: NavColumn; onNavigate: () => void }>) {
  if (column.type === "link") {
    if (!column.href) {
      return null;
    }

    return (
      <NavLink
        className="focus-ring-inset -mx-3 flex items-center rounded-none hover-surface px-3 py-3 font-mono text-sm font-light tracking-normal text-foreground uppercase"
        href={column.href}
        onClick={onNavigate}
      >
        {column.name}
      </NavLink>
    );
  }

  return (
    <AccordionItem className="border-b-0" value={column._key}>
      <AccordionTrigger className="focus-ring-inset -mx-3 rounded-none hover-surface px-3 py-3 font-mono text-sm font-light tracking-normal text-foreground uppercase hover:no-underline">
        {column.title}
      </AccordionTrigger>
      <AccordionContent>
        <div className="ml-1 grid gap-1 border-l-2 border-border pl-4">
          {/* oxlint-disable-next-line typescript/no-unnecessary-condition -- a draft column with no links yet projects `links` as null; the type is non-null only from `rule.required()` */}
          {column.links?.map((link: Readonly<ColumnLink>) => (
            <MenuLink
              description={link.description || ""}
              href={link.href || ""}
              icon={link.icon}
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

/** What the mobile drawer holds: header, navbar columns and CTA buttons. */
export function MobileMenuPanel({
  navbarData,
  settingsData,
  onNavigate,
}: Readonly<NavigationData & { onNavigate: () => void }>): JSX.Element {
  const { columns, buttons } = navbarData || {};

  return (
    <DrawerContent>
      <MenuHeader settingsData={settingsData} />

      <nav
        aria-label="Main"
        className="grid flex-1 content-start gap-1 overflow-y-auto px-6 pt-4"
      >
        <Accordion>
          {columns?.map((column) => (
            <MenuColumn
              column={column}
              key={column._key}
              onNavigate={onNavigate}
            />
          ))}
        </Accordion>
      </nav>

      {buttons && buttons.length > 0 ? (
        <div className="mt-auto grid border-t px-6 py-4">
          <SanityButtons
            buttonClassName="w-full justify-center font-mono font-normal text-sm uppercase tracking-wide"
            buttons={buttons}
            className="grid gap-3"
          />
        </div>
      ) : null}
    </DrawerContent>
  );
}
