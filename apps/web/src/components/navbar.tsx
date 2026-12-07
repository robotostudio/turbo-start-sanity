"use client";

import { sanitizeHref } from "@workspace/sanity-blocks/internal/safe-href";
import { SanityButtons } from "@workspace/sanity-blocks/internal/sanity-buttons";
import { cn } from "@workspace/tailwind-config/utils";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@workspace/ui/components/navigation-menu";
import { useEffect, useRef } from "react";

import { NavLink } from "@/components/elements/nav-link";
import { GithubStars } from "@/components/github-stars";
import { Logo } from "@/components/logo";
import { MobileMenu } from "@/components/mobile-menu";
import type { ColumnLink, MenuLinkIcons, NavigationData } from "@/types";

// Focus-visible mirrors the `hover-surface` wash so keyboard and pointer land
// on the same colour. The `data-nav-on` overrides win over both, keeping the
// translucent treatment where the bar sits on a fixed-ground section.
const NAV_LINK_CLASS =
  "hover-surface h-auto rounded-full bg-transparent px-3 py-2 font-light font-mono text-foreground text-sm uppercase tracking-normal outline-none focus-visible:bg-zinc-100 focus-visible:[outline:2px_dotted_currentColor]! focus-visible:outline-offset-2! dark:focus-visible:bg-zinc-900 data-[nav-on=dark]:text-white data-[nav-on=dark]:hover:bg-white/15 data-[nav-on=dark]:focus-visible:bg-white/15 data-[nav-on=light]:text-zinc-900 data-[nav-on=light]:hover:bg-zinc-900/10 data-[nav-on=light]:focus-visible:bg-zinc-900/10";

const TRIGGER_CLASS = cn(
  NAV_LINK_CLASS,
  "data-popup-open:bg-zinc-100 dark:data-popup-open:bg-zinc-900 data-[nav-on=dark]:data-popup-open:bg-white/15 data-[nav-on=light]:data-popup-open:bg-zinc-900/10"
);

// The outline pill draws itself in theme ink, which lands white-on-bright over
// a section whose ground is fixed regardless of theme. Filled variants carry
// their own ground and need nothing.
const NAV_OUTLINE_ADAPTIVE =
  "group-data-[nav-on=dark]:data-[variant=outline]:border-white group-data-[nav-on=dark]:data-[variant=outline]:text-white group-data-[nav-on=light]:data-[variant=outline]:border-zinc-900 group-data-[nav-on=light]:data-[variant=outline]:text-zinc-900";

const NAV_BUTTON_CLASS = cn(
  "h-9 px-4 font-mono font-normal text-sm uppercase tracking-wide",
  NAV_OUTLINE_ADAPTIVE
);

// One backdrop layer: the compositor re-filters every backdrop-filter element
// under the sticky bar on each scroll frame, so the blur and the saturate
// share a single filter and a single mask. The mask stays solid through most
// of the bar: a mask that fades early lets fine detail (the dot grid, a
// heading) show through sharp behind the links. Replaces five stacked radii
// that cost about twice as much to composite while scrolling (ROB-4664).
const BACKDROP_FILTER = "blur(8px) saturate(1.5)";
const BACKDROP_MASK =
  "linear-gradient(to bottom, black 0%, black 70%, transparent 95%)";

function ProgressiveBlur() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-0 h-[130%]"
    >
      <div
        className="absolute inset-0"
        style={{
          WebkitBackdropFilter: BACKDROP_FILTER,
          backdropFilter: BACKDROP_FILTER,
          WebkitMaskImage: BACKDROP_MASK,
          maskImage: BACKDROP_MASK,
        }}
      />
      <div className="absolute inset-0 bg-gradient-to-b from-background/30 via-30% via-background/25 to-transparent dark:from-background/70 dark:via-background/45" />
    </div>
  );
}

const BAR_MIDDLE = 32;

// Stamps the section's contrast on a link, or clears it when no section covers
// it. Compared first so an unchanged value never touches the DOM.
function applyContrast(el: HTMLElement, value: string) {
  if ((el.dataset.navOn ?? "") === value) {
    return;
  }
  if (value) {
    el.dataset.navOn = value;
  } else {
    delete el.dataset.navOn;
  }
}

// Section-aware contrast: sections that read dark or bright regardless of
// theme carry data-nav-contrast="dark|light". While one sits behind the middle
// of the bar, its value is stamped on each link so they can invert instantly.
function useNavContrast(headerRef: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const header = headerRef.current;
    if (!header) {
      return;
    }
    const behindBar = new Map<HTMLElement, DOMRect>();

    // Reads every rect before the first write: a write between two reads
    // forces a fresh layout for each link.
    const paint = () => {
      const items = header.querySelectorAll<HTMLElement>("[data-nav-adaptive]");
      const placed = Array.from(items, (item) => {
        const rect = item.getBoundingClientRect();
        return { item, middle: rect.left + rect.width / 2 };
      });
      for (const { item, middle } of placed) {
        let value = "";
        for (const [section, sectionRect] of behindBar) {
          if (sectionRect.left < middle && sectionRect.right > middle) {
            value = section.dataset.navContrast ?? "";
          }
        }
        applyContrast(item, value);
      }
    };

    const onIntersect = (entries: IntersectionObserverEntry[]) => {
      for (const entry of entries) {
        const section = entry.target as HTMLElement;
        if (entry.isIntersecting) {
          behindBar.set(section, entry.boundingClientRect);
        } else {
          behindBar.delete(section);
        }
      }
      paint();
    };

    let intersections: IntersectionObserver;
    const observeSections = () => {
      for (const section of document.querySelectorAll("[data-nav-contrast]")) {
        intersections.observe(section);
      }
    };
    const watchBarMiddle = () => {
      intersections?.disconnect();
      behindBar.clear();
      const below = window.innerHeight - BAR_MIDDLE - 1;
      intersections = new IntersectionObserver(onIntersect, {
        root: document,
        rootMargin: `-${BAR_MIDDLE}px 0px -${below}px 0px`,
      });
      observeSections();
    };

    watchBarMiddle();
    const mutations = new MutationObserver(observeSections);
    mutations.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("resize", watchBarMiddle);
    return () => {
      intersections.disconnect();
      mutations.disconnect();
      window.removeEventListener("resize", watchBarMiddle);
    };
  }, [headerRef]);
}

export function Navbar({
  navbarData,
  settingsData,
  menuIcons,
  stars,
}: Readonly<
  NavigationData & { menuIcons?: MenuLinkIcons; stars?: number | null }
>) {
  const { columns, buttons, gitHubUrl } = navbarData || {};
  const { siteTitle, logos } = settingsData || {};
  const headerRef = useRef<HTMLElement>(null);
  useNavContrast(headerRef);

  return (
    <header
      className="absolute inset-x-0 top-0 z-40 w-full lg:nav-exit lg:sticky lg:before:absolute lg:before:inset-x-0 lg:before:bottom-full lg:before:h-screen lg:before:bg-background lg:before:content-['']"
      ref={headerRef}
    >
      <ProgressiveBlur />
      <div className="container relative">
        <div className="flex h-16 items-center justify-between">
          <div className="flex h-10 flex-1 items-center">
            <Logo
              alt={siteTitle ?? "Turbo Start Sanity"}
              className="h-5 w-auto object-left"
              image={logos?.logo}
              imageDark={logos?.logoDark}
              priority
            />
          </div>

          <NavigationMenu
            aria-label="Main"
            className="hidden lg:flex"
            closeDelay={150}
            viewport
          >
            <NavigationMenuList className="gap-8">
              {columns?.map((column) => {
                if (column.type === "column") {
                  return (
                    <NavigationMenuItem key={column._key}>
                      <NavigationMenuTrigger
                        className={TRIGGER_CLASS}
                        data-nav-adaptive=""
                      >
                        {column.title}
                      </NavigationMenuTrigger>
                      <NavigationMenuContent>
                        <ul className="flex w-max max-w-sm flex-col gap-1 p-2">
                          {column.links?.map((link: ColumnLink) => {
                            const href = sanitizeHref(link.href);
                            if (!href) {
                              return null;
                            }
                            return (
                              <li key={link._key}>
                                <NavigationMenuLink
                                  className="hover-surface group flex flex-col gap-0.5 rounded-none px-3 py-2.5 focus-ring-inset"
                                  closeOnClick
                                  render={<NavLink href={href} />}
                                >
                                  <span className="font-light font-mono text-foreground text-sm uppercase tracking-normal">
                                    {link.name}
                                  </span>
                                  {link.description ? (
                                    <span className="line-clamp-2 text-muted-foreground text-sm">
                                      {link.description}
                                    </span>
                                  ) : null}
                                </NavigationMenuLink>
                              </li>
                            );
                          })}
                        </ul>
                      </NavigationMenuContent>
                    </NavigationMenuItem>
                  );
                }
                if (column.type === "link") {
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
                }
                return null;
              })}
            </NavigationMenuList>
          </NavigationMenu>

          <div
            className="group hidden flex-1 items-center justify-end gap-2 lg:flex"
            data-nav-adaptive=""
          >
            <GithubStars gitHubUrl={gitHubUrl} stars={stars} />
            <SanityButtons
              buttonClassName={NAV_BUTTON_CLASS}
              buttons={buttons || []}
              className="flex items-center gap-2"
              size="sm"
            />
          </div>

          <div className="flex flex-1 items-center justify-end gap-2 lg:hidden">
            <GithubStars
              className="-mr-2"
              gitHubUrl={gitHubUrl}
              stars={stars}
            />
            <MobileMenu
              menuIcons={menuIcons}
              navbarData={navbarData}
              settingsData={settingsData}
            />
          </div>
        </div>
      </div>
    </header>
  );
}
