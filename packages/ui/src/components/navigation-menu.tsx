"use client";

import { NavigationMenu as NavMenuPrimitive } from "@base-ui/react/navigation-menu";
import { cn } from "@workspace/tailwind-config/utils";
import { cva } from "class-variance-authority";
import { ChevronDown } from "lucide-react";
import type { JSX } from "react";
import type * as React from "react";

function NavigationMenu({
  className,
  children,
  viewport = true,
  ...props
}: React.ComponentProps<typeof NavMenuPrimitive.Root> & {
  viewport?: boolean;
}): JSX.Element {
  return (
    <NavMenuPrimitive.Root
      className={cn(
        "group/navigation-menu relative flex h-full max-w-max flex-1 items-center justify-center",
        className,
      )}
      data-slot="navigation-menu"
      data-viewport={viewport}
      {...props}
    >
      {children}
      {viewport && (
        <NavMenuPrimitive.Portal>
          <NavMenuPrimitive.Positioner
            align="center"
            className="isolate z-50 h-(--positioner-height) w-(--positioner-width) max-w-(--available-width) transition-[top,left,right,bottom] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] before:absolute before:inset-x-0 before:-top-6 before:h-6 before:content-[''] data-instant:transition-none motion-reduce:transition-none"
            collisionPadding={16}
            sideOffset={22}
          >
            <NavMenuPrimitive.Popup className="relative h-(--popup-height) w-(--popup-width) origin-(--transform-origin) overflow-hidden rounded-none border bg-background text-foreground shadow-sm transition-[opacity,transform,width,height,scale,translate] duration-[0.35s] ease-[cubic-bezier(0.22,1,0.36,1)] outline-none data-ending-style:scale-95 data-ending-style:opacity-0 data-ending-style:duration-150 data-starting-style:scale-95 data-starting-style:opacity-0 motion-reduce:transition-none">
              <NavMenuPrimitive.Viewport
                className="relative size-full overflow-hidden"
                data-slot="navigation-menu-viewport"
              />
            </NavMenuPrimitive.Popup>
          </NavMenuPrimitive.Positioner>
        </NavMenuPrimitive.Portal>
      )}
    </NavMenuPrimitive.Root>
  );
}

function NavigationMenuList({
  className,
  ...props
}: React.ComponentProps<typeof NavMenuPrimitive.List>): JSX.Element {
  return (
    <NavMenuPrimitive.List
      className={cn(
        "group flex h-full flex-1 list-none items-center justify-center",
        className,
      )}
      data-slot="navigation-menu-list"
      {...props}
    />
  );
}

function NavigationMenuItem({
  className,
  ...props
}: React.ComponentProps<typeof NavMenuPrimitive.Item>): JSX.Element {
  return (
    <NavMenuPrimitive.Item
      className={cn("relative flex h-full items-center", className)}
      data-slot="navigation-menu-item"
      {...props}
    />
  );
}

const navigationMenuTriggerStyle = cva(
  "group focus-ring inline-flex h-full w-max items-center justify-center rounded-md bg-background px-5 py-2 text-sm font-medium hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground disabled:pointer-events-none disabled:opacity-50 data-popup-open:bg-accent/50",
);

function NavigationMenuTrigger({
  className,
  children,
  ...props
}: React.ComponentProps<typeof NavMenuPrimitive.Trigger>): JSX.Element {
  return (
    <NavMenuPrimitive.Trigger
      className={cn(navigationMenuTriggerStyle(), "group", className)}
      data-slot="navigation-menu-trigger"
      {...props}
    >
      {children}{" "}
      <ChevronDown
        aria-hidden="true"
        className="relative top-px ml-1 size-3 transition duration-300 group-data-popup-open:rotate-180"
      />
    </NavMenuPrimitive.Trigger>
  );
}

function NavigationMenuContent({
  className,
  ...props
}: React.ComponentProps<typeof NavMenuPrimitive.Content>): JSX.Element {
  return (
    <NavMenuPrimitive.Content
      className={cn(
        "h-full w-auto transition-[opacity,transform,translate,height] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] data-ending-style:opacity-0 data-starting-style:opacity-0 data-[activation-direction=left]:data-starting-style:translate-x-6 data-[activation-direction=right]:data-starting-style:-translate-x-6 motion-reduce:transition-none",
        className,
      )}
      data-slot="navigation-menu-content"
      {...props}
    />
  );
}

function NavigationMenuLink({
  className,
  ...props
}: React.ComponentProps<typeof NavMenuPrimitive.Link>): JSX.Element {
  return (
    <NavMenuPrimitive.Link
      className={cn("focus-ring flex h-full", className)}
      data-slot="navigation-menu-link"
      {...props}
    />
  );
}

export {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
  // oxlint-disable-next-line react/only-export-components -- shadcn API: navigationMenuTriggerStyle styles a plain link as a trigger, so it ships with the component
  navigationMenuTriggerStyle,
};
