import { BlockHeader } from "@workspace/sanity-blocks/internal/block-header";
import {
  FacebookIcon,
  GithubIcon,
  InstagramBrandIcon,
  LinkedinBrandIcon,
  RedditBrandIcon,
  SlackIcon,
  XLogoIcon,
  YoutubeIcon,
} from "@workspace/sanity-blocks/internal/icons";
import { NewTabNote } from "@workspace/sanity-blocks/internal/new-tab-note";
import { sanitizeHref } from "@workspace/sanity-blocks/internal/safe-href";
import { SanityImage } from "@workspace/sanity-blocks/internal/sanity-image";
import type { SanityImageData } from "@workspace/sanity-blocks/internal/sanity-image";
import { ArrowRight } from "lucide-react";
import { stegaClean } from "next-sanity";
import Link from "next/link";
import type { ComponentType, JSX } from "react";

export interface SocialGridItem {
  _key: string;
  platform?: string | null;
  label?: string | null;
  logo?: SanityImageData | null;
  href?: string | null;
  openInNewTab?: boolean | null;
}

export interface SocialGridProps {
  eyebrow?: string | null;
  title?: string | null;
  subtitle?: string | null;
  socials?: SocialGridItem[] | null;
}

type IconProps = Readonly<{ className?: string }>;

const PLATFORM_ICONS = {
  reddit: RedditBrandIcon,
  x: XLogoIcon,
  youtube: YoutubeIcon,
  github: GithubIcon,
  linkedin: LinkedinBrandIcon,
  facebook: FacebookIcon,
  instagram: InstagramBrandIcon,
  slack: SlackIcon,
} satisfies Record<string, ComponentType<IconProps>>;

/** Own keys only, so a value like "toString" never reaches the prototype. */
function isPlatform(key: string): key is keyof typeof PLATFORM_ICONS {
  return Object.hasOwn(PLATFORM_ICONS, key);
}

/** The platform's logo if one was uploaded, else its built-in icon. */
function SocialMedia({
  logo,
  platform,
}: Readonly<Pick<SocialGridItem, "logo" | "platform">>) {
  // stegaClean: `platform` is not on the default stega denylist, so in
  // Presentation the raw value carries invisible characters and the lookup
  // misses — no icons in preview, icons in production.
  const key = stegaClean(platform);
  const Icon = key && isPlatform(key) ? PLATFORM_ICONS[key] : undefined;

  const iconMedia = Icon ? (
    <Icon className="h-[42px] w-auto fill-current" />
  ) : null;

  return logo?.id ? (
    <span className="flex h-[42px] shrink-0 items-center justify-center">
      <SanityImage
        className="h-[42px] w-auto max-w-full object-contain opacity-90 invert group-hover:invert-0 dark:invert-0"
        height={42}
        image={logo}
        width={47}
      />
    </span>
  ) : (
    iconMedia
  );
}

/** The four corner ticks that show on hover. */
function SocialCorners() {
  return (
    <>
      <span
        aria-hidden="true"
        className="absolute -top-3 -left-3 size-2 border-r border-b border-accent-green-foreground opacity-0 transition-opacity duration-200 group-hover:opacity-100"
      />
      <span
        aria-hidden="true"
        className="absolute -top-3 -right-3 size-2 border-b border-l border-accent-green-foreground opacity-0 transition-opacity duration-200 group-hover:opacity-100"
      />
      <span
        aria-hidden="true"
        className="absolute -bottom-3 -left-3 size-2 border-t border-r border-accent-green-foreground opacity-0 transition-opacity duration-200 group-hover:opacity-100"
      />
      <span
        aria-hidden="true"
        className="absolute -right-3 -bottom-3 size-2 border-t border-l border-accent-green-foreground opacity-0 transition-opacity duration-200 group-hover:opacity-100"
      />
    </>
  );
}

function SocialCard({ social }: Readonly<{ social: SocialGridItem }>) {
  const { platform, label, logo, openInNewTab } = social;
  const href = sanitizeHref(social.href);
  const displayLabel = label || platform || "";

  const card = (
    <div className="group relative min-h-[260px] overflow-hidden text-foreground transition-colors hover:bg-accent-green sm:aspect-[360/248] sm:min-h-0">
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <span className="relative flex size-[100px] items-center justify-center bg-background text-foreground transition-colors duration-200 group-hover:bg-black group-hover:text-white">
          <SocialCorners />
          <SocialMedia logo={logo} platform={platform} />
        </span>
      </div>
      <span className="absolute bottom-2 left-2 flex max-w-[calc(100%-1rem)] items-center bg-background px-[5px] py-[4px] font-mono text-sm leading-none font-light text-foreground uppercase transition-colors duration-200 group-hover:bg-black group-hover:text-white sm:py-[2.5px] dark:group-hover:bg-background dark:group-hover:text-foreground">
        <span className="min-w-0 truncate">{displayLabel}</span>
        {href ? (
          <ArrowRight
            aria-hidden="true"
            className="h-4 w-0 shrink-0 overflow-hidden opacity-0 transition-[margin,width,opacity] duration-200 group-hover:ml-1 group-hover:w-4 group-hover:opacity-100"
          />
        ) : null}
      </span>
    </div>
  );

  if (href) {
    return (
      <Link
        className="focus-ring-inset block focus-visible:[outline-style:solid]!"
        href={href}
        rel={openInNewTab === true ? "noopener noreferrer" : undefined}
        target={openInNewTab === true ? "_blank" : undefined}
      >
        {card}
        {openInNewTab === true ? <NewTabNote /> : null}
      </Link>
    );
  }

  return card;
}

export function SocialGrid({
  eyebrow,
  title,
  subtitle,
  socials,
}: Readonly<SocialGridProps>): JSX.Element | null {
  if (!(Array.isArray(socials) && socials.length > 0)) {
    return null;
  }

  return (
    <section className="block-section">
      <div className="container">
        <BlockHeader eyebrow={eyebrow} title={title}>
          {subtitle ? (
            <p className="max-w-xl body-text text-muted-foreground">
              {subtitle}
            </p>
          ) : null}
        </BlockHeader>
        <div className="bleed-x mt-12 grid grid-cols-1 bg-background bg-grid-dots bg-size-[5.7px_6px] text-zinc-800 sm:grid-cols-2 md:mt-16 lg:grid-cols-4 dark:text-zinc-50">
          {socials.map((social) => (
            <SocialCard key={social._key} social={social} />
          ))}
        </div>
      </div>
    </section>
  );
}
