import type { JSX } from "react";

import { normalizedLogoHeight } from "../internal/logo-height";
import { LogoLinkCell } from "../internal/logo-link-cell";
import { LOGO_HEIGHT, logoCloudRepeats } from "./logo-cloud-repeats";
import type { LogoCloudLogo } from "./logo-cloud-repeats";
import { MarqueeTrack } from "./marquee-track";

export type { LogoCloudLogo } from "./logo-cloud-repeats";

export interface LogoCloudProps {
  logos?: LogoCloudLogo[] | null;
}

function Logo({ logo }: Readonly<{ logo: LogoCloudLogo }>) {
  return (
    <LogoLinkCell
      cellClassName="flex shrink-0 items-center justify-center"
      height={80}
      href={logo.href}
      image={logo.image}
      imageClassName="w-auto object-contain"
      imageStyle={{ height: normalizedLogoHeight(logo.image, LOGO_HEIGHT) }}
      openInNewTab={logo.openInNewTab}
      width={240}
    />
  );
}

export function LogoCloud({
  logos,
}: Readonly<LogoCloudProps>): JSX.Element | null {
  if (!(Array.isArray(logos) && logos.length > 0)) {
    return null;
  }

  const repeats = logoCloudRepeats(logos);

  return (
    <MarqueeTrack
      cycle={logos.map((logo) => (
        <Logo key={logo._key} logo={logo} />
      ))}
      durationSeconds={repeats * 35}
      repeats={repeats}
    />
  );
}
