import { cn } from "@workspace/tailwind-config/utils";
import type { JSX } from "react";

import { NewTabNote } from "../internal/new-tab-note";
import { AttributionLogo, ScreenshotImage } from "./showcase-media";
import type { CardView } from "./showcase-media";

function FocusBrackets() {
  const corner =
    "absolute size-2 border-accent-green-foreground opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100";

  return (
    <>
      <span
        aria-hidden="true"
        className={cn(corner, "-top-3 -left-3 border-r border-b")}
      />
      <span
        aria-hidden="true"
        className={cn(corner, "-top-3 -right-3 border-b border-l")}
      />
      <span
        aria-hidden="true"
        className={cn(corner, "-bottom-3 -left-3 border-t border-r")}
      />
      <span
        aria-hidden="true"
        className={cn(corner, "-right-3 -bottom-3 border-t border-l")}
      />
    </>
  );
}

/** The logo, or the name when there is no logo, on a white chip. */
function BannerChip({
  clickable,
  featured,
}: Readonly<{ clickable: boolean; featured: CardView }>) {
  return (
    <span className="relative flex items-center justify-center bg-background px-4 py-4 text-foreground group-hover:bg-black group-hover:text-white group-focus-visible:bg-black group-focus-visible:text-white">
      {clickable ? <FocusBrackets /> : null}
      {featured.logo ? (
        <AttributionLogo
          base={28}
          className="invert group-hover:invert-0 group-focus-visible:invert-0 dark:invert-0"
          decorative={clickable}
          item={featured}
        />
      ) : (
        <span className="text-lg font-normal tracking-[-0.015em]">
          {featured.name}
        </span>
      )}
    </span>
  );
}

/** The dotted side panel that holds the chip. */
function BannerPanel({
  clickable,
  featured,
}: Readonly<{ clickable: boolean; featured: CardView }>) {
  return (
    <div className="relative flex min-h-64 items-center justify-center overflow-hidden bg-grid-dots p-8 text-foreground sm:min-h-80 lg:min-h-0 lg:p-14">
      {clickable ? (
        <span
          aria-hidden="true"
          className="absolute inset-0 bg-accent-green opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"
        />
      ) : null}
      <BannerChip clickable={clickable} featured={featured} />
    </div>
  );
}

function BannerScreenshot({
  clickable,
  featured,
}: Readonly<{ clickable: boolean; featured: CardView }>) {
  return (
    <div
      className="relative aspect-video w-full overflow-hidden bg-muted before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:z-10 before:h-28 before:bg-gradient-to-b before:from-black/60 before:to-transparent before:content-['']"
      data-nav-contrast="dark"
    >
      <ScreenshotImage
        decorative={clickable}
        loading="lazy"
        name={featured.name}
        screenshot={featured.screenshot}
        sizes="(min-width: 1024px) calc(100vw - 376px), 100vw"
      />
    </div>
  );
}

export function FeaturedBanner({
  featured,
  side = "left",
}: Readonly<{ featured: CardView; side?: "left" | "right" }>): JSX.Element {
  const panelRight = side === "right";
  const clickable = Boolean(featured.url);
  const panel = <BannerPanel clickable={clickable} featured={featured} />;

  const screenshot = (
    <BannerScreenshot clickable={clickable} featured={featured} />
  );

  const inner = (
    <div
      className={cn(
        "grid gap-2 lg:grid-cols-[minmax(0,23rem)_minmax(0,1fr)]",
        panelRight && "lg:grid-cols-[minmax(0,1fr)_minmax(0,23rem)]",
      )}
    >
      {panelRight ? (
        <>
          <div className="order-last lg:order-none">{screenshot}</div>
          {panel}
        </>
      ) : (
        <>
          {panel}
          {screenshot}
        </>
      )}
    </div>
  );

  return (
    <div className="container">
      {clickable && featured.url ? (
        <a
          className="group focus-ring block outline-none"
          href={featured.url}
          rel="noopener noreferrer"
          target="_blank"
        >
          <span className="sr-only">{`Visit ${featured.name}`}</span>
          {inner}
          <NewTabNote />
        </a>
      ) : (
        inner
      )}
    </div>
  );
}
