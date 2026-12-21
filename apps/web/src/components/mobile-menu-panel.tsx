"use client";

import { SanityButtons } from "@workspace/sanity-blocks/internal/sanity-buttons";
import { Accordion } from "@workspace/ui/components/accordion";
import {
  DrawerClose,
  DrawerContent,
  DrawerTitle,
} from "@workspace/ui/components/base-drawer";
import { Button } from "@workspace/ui/components/button";
import { X } from "lucide-react";
import type { JSX } from "react";

import { Logo } from "@/components/logo";
import { MenuColumn } from "@/components/mobile-menu-column";
import type { MenuLinkIcons, NavigationData } from "@/types";
import { getSiteHost } from "@/utils";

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
          alt={siteTitle || getSiteHost()}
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

/** What the mobile drawer holds: header, navbar columns and CTA buttons. */
export function MobileMenuPanel({
  navbarData,
  settingsData,
  menuIcons,
  onNavigate,
}: Readonly<
  NavigationData & { menuIcons?: MenuLinkIcons; onNavigate: () => void }
>): JSX.Element {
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
              menuIcons={menuIcons}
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
