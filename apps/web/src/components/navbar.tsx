"use client";

import { SanityButtons } from "@workspace/sanity-blocks/internal/sanity-buttons";
import { cn } from "@workspace/tailwind-config/utils";
import type { JSX } from "react";
import { useRef } from "react";

import { DesktopNav } from "@/components/desktop-nav";
import { GithubStars } from "@/components/github-stars";
import { Logo } from "@/components/logo";
import { MobileMenu } from "@/components/mobile-menu";
import { useNavContrast } from "@/components/use-nav-contrast";
import type { MenuLinkIcons, NavigationData } from "@/types";
import { getSiteHost } from "@/utils";

// The outline pill draws itself in theme ink, which lands white-on-bright over
// a section whose ground is fixed regardless of theme. Filled variants carry
// their own ground and need nothing.
const NAV_OUTLINE_ADAPTIVE =
  "group-data-[nav-on=dark]:data-[variant=outline]:border-white group-data-[nav-on=dark]:data-[variant=outline]:text-white group-data-[nav-on=light]:data-[variant=outline]:border-zinc-900 group-data-[nav-on=light]:data-[variant=outline]:text-zinc-900";

const NAV_BUTTON_CLASS = cn(
  "h-9 px-4 font-mono text-sm font-normal tracking-wide uppercase",
  NAV_OUTLINE_ADAPTIVE,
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
      <div className="absolute inset-0 bg-gradient-to-b from-background/30 via-background/25 via-30% to-transparent dark:from-background/70 dark:via-background/45" />
    </div>
  );
}

type NavbarProps = NavigationData & {
  menuIcons?: MenuLinkIcons;
  stars?: number | null;
};

/** GitHub stars and the CTA buttons, desktop only. */
function NavActions({
  buttons,
  gitHubUrl,
  stars,
}: Readonly<{
  buttons: NonNullable<NavbarProps["navbarData"]>["buttons"] | undefined;
  gitHubUrl: NonNullable<NavbarProps["navbarData"]>["gitHubUrl"] | undefined;
  stars: NavbarProps["stars"];
}>) {
  return (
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
  );
}

export function Navbar({
  navbarData,
  settingsData,
  menuIcons,
  stars,
}: Readonly<NavbarProps>): JSX.Element {
  const { columns, buttons, gitHubUrl } = navbarData || {};
  const { siteTitle, logos } = settingsData || {};
  const headerRef = useRef<HTMLElement>(null);
  useNavContrast(headerRef);

  return (
    <header
      className="absolute inset-x-0 top-0 z-40 w-full lg:sticky lg:nav-exit lg:before:absolute lg:before:inset-x-0 lg:before:bottom-full lg:before:h-screen lg:before:bg-background lg:before:content-['']"
      ref={headerRef}
    >
      <ProgressiveBlur />
      <div className="relative container">
        <div className="flex h-16 items-center justify-between">
          <div className="flex h-10 flex-1 items-center">
            <Logo
              alt={siteTitle || getSiteHost()}
              className="h-5 w-auto object-left"
              image={logos?.logo}
              imageDark={logos?.logoDark}
              priority
            />
          </div>

          <DesktopNav columns={columns} />

          <NavActions buttons={buttons} gitHubUrl={gitHubUrl} stars={stars} />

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
