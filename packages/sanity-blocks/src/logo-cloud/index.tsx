"use client";

import type { SanityImageData } from "@workspace/sanity-blocks/internal/sanity-image";
import type { JSX } from "react";
import { useRef } from "react";

import { normalizedLogoHeight } from "../internal/logo-height";
import { LogoLinkCell } from "../internal/logo-link-cell";

export interface LogoCloudLogo {
  _key: string;
  href?: string | null;
  image?: SanityImageData | null;
  openInNewTab?: boolean | null;
}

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
      imageStyle={{
        height: normalizedLogoHeight(logo.image, {
          base: 28,
          min: 24,
          max: 32,
        }),
      }}
      openInNewTab={logo.openInNewTab}
      width={240}
    />
  );
}

const HOVER_PLAYBACK_RATE = 0.6;

const CYCLE_CLASS = "flex shrink-0 items-center gap-12 pr-12";

/**
 * The real cycle, then the hidden copies that keep the marquee full while it
 * loops.
 */
function LogoCycles({
  logos,
  repeats,
}: Readonly<{ logos: LogoCloudLogo[]; repeats: number }>) {
  // Each logo repeats once per cycle, so its key carries the cycle too.
  const loopLogos = Array.from({ length: repeats }, (_, cycle) =>
    logos.map((logo) => ({ key: `dup-${cycle}-${logo._key}`, logo })),
  ).flat();

  const fillerCycles = Math.max(0, repeats - 1);

  return (
    <>
      <div className={CYCLE_CLASS}>
        {logos.map((logo) => (
          <Logo key={logo._key} logo={logo} />
        ))}
      </div>
      {Array.from({ length: fillerCycles }, (_, cycle) => (
        <div
          aria-hidden="true"
          className={CYCLE_CLASS}
          inert
          key={`fill-${cycle}`}
        >
          {logos.map((logo) => (
            <Logo key={`fill-${cycle}-${logo._key}`} logo={logo} />
          ))}
        </div>
      ))}
      <div aria-hidden="true" className={CYCLE_CLASS} inert>
        {loopLogos.map(({ key, logo }) => (
          <Logo key={key} logo={logo} />
        ))}
      </div>
    </>
  );
}

export function LogoCloud({
  logos,
}: Readonly<LogoCloudProps>): JSX.Element | null {
  const trackRef = useRef<HTMLDivElement>(null);

  if (!(Array.isArray(logos) && logos.length > 0)) {
    return null;
  }

  const repeats = Math.max(1, Math.ceil(20 / logos.length));

  const setPlaybackRate = (rate: number) => {
    for (const animation of trackRef.current?.getAnimations() ?? []) {
      animation.playbackRate = rate;
    }
  };

  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- hover only slows the marquee; keyboard focus pauses it through `focus-within`.
    <section
      aria-label="Logo cloud"
      className="overflow-hidden bg-accent-green py-6"
      id="logo-cloud"
      onMouseEnter={() => setPlaybackRate(HOVER_PLAYBACK_RATE)}
      onMouseLeave={() => setPlaybackRate(1)}
    >
      <div
        className="flex w-max animate-marquee items-center focus-within:[animation-play-state:paused] motion-reduce:animate-none"
        ref={trackRef}
        style={{ animationDuration: `${repeats * 35}s` }}
      >
        <LogoCycles logos={logos} repeats={repeats} />
      </div>
    </section>
  );
}
