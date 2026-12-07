"use client";

import { cn } from "@workspace/tailwind-config/utils";
import {
  Drawer,
  DrawerBackdrop,
  DrawerPopup,
  DrawerPortal,
  DrawerTrigger,
  DrawerViewport,
} from "@workspace/ui/components/base-drawer";
import { Button } from "@workspace/ui/components/button";
import { useMediaQuery } from "@workspace/ui/hooks/use-media-query";
import { Menu } from "lucide-react";
import { usePathname } from "next/navigation";
import type { JSX } from "react";
import { Suspense, useEffect, useEffectEvent, useState } from "react";

import { MobileMenuPanel } from "@/components/mobile-menu-panel";
import type { MenuLinkIcons, NavigationData } from "@/types";

const TABLET_QUERY = "(min-width: 768px) and (max-width: 1023.98px)";

const DESKTOP_QUERY = "(min-width: 1024px)";

const VIEWPORT_ANCHOR = {
  bottom: "items-end justify-center",
  right: "items-stretch justify-end",
} as const;

const POPUP_SLIDE = {
  bottom:
    "h-dvh origin-bottom [transform:translateY(var(--drawer-swipe-movement-y,0px))] data-starting-style:[transform:translateY(100%)] data-ending-style:[transform:translateY(100%)]",
  right:
    "h-dvh max-w-md border-s origin-right [transform:translateX(var(--drawer-swipe-movement-x,0px))] data-starting-style:[transform:translateX(100%)] data-ending-style:[transform:translateX(100%)]",
} as const;

/** The drawer's open state, and the side it slides in from. */
function useMenuDrawer() {
  const [isOpen, setIsOpen] = useState(false);
  const isTablet = useMediaQuery(TABLET_QUERY);
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const liveSide = isTablet === true ? "right" : "bottom";

  // Freeze the anchor at open-time and keep it for the whole session, so crossing
  // the breakpoint (e.g. a tablet rotation) or closing never re-anchors a visible
  // panel — re-anchoring on close would jump the sheet mid-exit-animation.
  const [side, setSide] = useState<"bottom" | "right">(liveSide);

  if (isOpen && (isDesktop === true || side !== liveSide)) {
    setIsOpen(false);
  }

  // On desktop the trigger is display:none, so focus would drop to body.
  const finalFocus =
    isDesktop === true
      ? () => document.querySelector<HTMLElement>("header a[href]")
      : undefined;

  function handleOpenChange(next: boolean) {
    if (next) {
      setSide(liveSide);
    }

    setIsOpen(next);
  }

  function closeMenu() {
    setIsOpen(false);
  }

  return { isOpen, side, finalFocus, handleOpenChange, closeMenu };
}

export function MobileMenu({
  navbarData,
  settingsData,
  menuIcons,
}: Readonly<NavigationData & { menuIcons?: MenuLinkIcons }>): JSX.Element {
  const { isOpen, side, finalFocus, handleOpenChange, closeMenu } =
    useMenuDrawer();

  return (
    <Drawer
      onOpenChange={handleOpenChange}
      open={isOpen}
      swipeDirection={side === "right" ? "right" : "down"}
    >
      <Suspense fallback={null}>
        <CloseOnNavigate onNavigate={closeMenu} />
      </Suspense>
      <OpenMenuButton />

      <DrawerPortal>
        <DrawerBackdrop />
        <DrawerViewport className={VIEWPORT_ANCHOR[side]}>
          <DrawerPopup
            className={cn(
              "w-full pb-[env(safe-area-inset-bottom)]",
              POPUP_SLIDE[side],
            )}
            finalFocus={finalFocus}
          >
            <MobileMenuPanel
              menuIcons={menuIcons}
              navbarData={navbarData}
              onNavigate={closeMenu}
              settingsData={settingsData}
            />
          </DrawerPopup>
        </DrawerViewport>
      </DrawerPortal>
    </Drawer>
  );
}

function OpenMenuButton() {
  return (
    <DrawerTrigger
      render={
        <Button
          className="rounded-none focus-visible:outline-offset-0!"
          size="icon"
          variant="ghost"
        >
          <Menu className="size-4" />
          <span className="sr-only">Open menu</span>
        </Button>
      }
    />
  );
}

function CloseOnNavigate({ onNavigate }: Readonly<{ onNavigate: () => void }>) {
  const pathname = usePathname();
  // An effect event: it always calls the latest `onNavigate`, and only a
  // route change (`pathname`) fires the effect.
  const onRouteChange = useEffectEvent(onNavigate);

  useEffect(() => {
    onRouteChange();
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- pathname is the trigger: the effect runs once per route change and reads nothing from it
  }, [pathname]);

  return null;
}
