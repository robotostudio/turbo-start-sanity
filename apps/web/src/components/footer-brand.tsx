import {
  FacebookIcon,
  InstagramBrandIcon,
  LinkedinBrandIcon,
  RedditBrandIcon,
  XBrandIcon,
  YoutubeIcon,
} from "@workspace/sanity-blocks/internal/icons";
import { NEW_TAB_NOTE } from "@workspace/sanity-blocks/internal/new-tab-note";
import { sanitizeHref } from "@workspace/sanity-blocks/internal/safe-href";
import type {
  QueryFooterDataResult,
  QueryGlobalSeoSettingsResult,
} from "@workspace/sanity/types";
import Link from "next/link";
import type { JSX } from "react";

import { Logo } from "@/components/logo";
import { getSiteHost } from "@/utils";

type SettingsData = NonNullable<QueryGlobalSeoSettingsResult>;

interface SocialLinksProps {
  data: SettingsData["socialLinks"];
}

/** The site's social profiles, in display order, without the unset ones. */
function socialLinkList(data: NonNullable<SocialLinksProps["data"]>) {
  const { facebook, twitter, instagram, youtube, linkedin, reddit } = data;

  return [
    {
      url: instagram,
      Icon: InstagramBrandIcon,
      label: "Follow us on Instagram",
    },
    {
      url: facebook,
      Icon: FacebookIcon,
      label: "Follow us on Facebook",
    },
    { url: twitter, Icon: XBrandIcon, label: "Follow us on Twitter" },
    {
      url: linkedin,
      Icon: LinkedinBrandIcon,
      label: "Follow us on LinkedIn",
    },
    {
      url: youtube,
      Icon: YoutubeIcon,
      label: "Subscribe to our YouTube channel",
    },
    {
      url: reddit,
      Icon: RedditBrandIcon,
      label: "Join us on Reddit",
    },
  ].flatMap((link) => {
    const url = sanitizeHref(link.url);

    return url ? [{ ...link, url }] : [];
  });
}

function SocialLinks({ data }: Readonly<SocialLinksProps>) {
  if (!data) {
    return null;
  }

  const socialLinks = socialLinkList(data);

  return (
    <ul className="-mx-1.5 flex items-center">
      {socialLinks.map(({ url, Icon, label }, index) => (
        <li key={`social-link-${url}-${index.toString()}`}>
          <Link
            aria-label={`${label}${NEW_TAB_NOTE}`}
            className="focus-ring-inset group inline-flex cursor-pointer items-center justify-center p-1.5 focus-visible:outline-accent-green-foreground!"
            href={url}
            prefetch={false}
            rel="noopener noreferrer"
            target="_blank"
          >
            <Icon className="h-[18px] w-auto fill-accent-green-foreground transition-opacity duration-200 group-hover:opacity-75" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

function SystemsOperationalPill() {
  return (
    <div className="flex items-center gap-2 rounded-full bg-accent-green-foreground px-3 py-1">
      <span
        aria-hidden="true"
        className="size-2 shrink-0 rounded-full bg-accent-green"
      />
      <span className="font-mono text-xs leading-5 tracking-[0.3px] text-accent-green uppercase">
        All systems operational
      </span>
    </div>
  );
}

/** The logo, the subtitle, the status pill and the social links. */
export function FooterBrand({
  subtitle,
  settingsData,
}: Readonly<{
  subtitle: NonNullable<QueryFooterDataResult>["subtitle"];
  settingsData: SettingsData;
}>): JSX.Element {
  const { siteTitle, socialLinks, logos } = settingsData;
  const logo = logos?.logo;
  const footerLogo = logos?.footerLogo;

  return (
    <div className="flex w-full max-w-96 shrink flex-col items-start gap-6 lg:items-start">
      <div className="flex flex-col items-start gap-4 lg:items-start">
        <span className="flex items-center gap-2">
          <Logo
            alt={siteTitle || getSiteHost()}
            className={
              footerLogo
                ? "h-5 w-auto object-left"
                : "h-5 w-auto object-left brightness-0"
            }
            image={footerLogo ?? logo}
            linkClassName="focus-ring focus-visible:outline-accent-green-foreground!"
          />
        </span>
        {subtitle && (
          <p className="text-sm leading-5 tracking-[0.24px] text-accent-green-foreground/70">
            {subtitle}
          </p>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-4 sm:contents">
        <SystemsOperationalPill />
        {socialLinks && <SocialLinks data={socialLinks} />}
      </div>
    </div>
  );
}
