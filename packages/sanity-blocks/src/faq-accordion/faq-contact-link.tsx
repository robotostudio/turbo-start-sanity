import { NEW_TAB_NOTE } from "@workspace/sanity-blocks/internal/new-tab-note";
import { sanitizeHref } from "@workspace/sanity-blocks/internal/safe-href";
import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import type { JSX } from "react";

import type { FaqLink } from "./index";

/** The contact line under the answers; nothing when its href is unsafe. */
export function FaqContactLink({
  link,
}: Readonly<{ link: FaqLink }>): JSX.Element | null {
  const href = sanitizeHref(link.href);

  if (!(href && (link.description || link.title))) {
    return null;
  }

  const newTab = link.openInNewTab === true;

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {link.title && (
        <p className="text-base text-muted-foreground" data-inline-edit>
          {link.title}
        </p>
      )}
      <Link
        aria-label={`${link.description || link.title || "Learn more"}${
          newTab ? NEW_TAB_NOTE : ""
        }`}
        className="focus-ring group inline-flex items-center gap-2 rounded-full py-1.5 pr-1.5 pl-1 focus-visible:outline-offset-0!"
        href={href}
        rel={newTab ? "noopener noreferrer" : undefined}
        target={newTab ? "_blank" : "_self"}
      >
        {link.description && (
          <p className="text-base leading-7 font-normal text-foreground">
            {link.description}
          </p>
        )}
        <span className="flex items-center justify-center overflow-hidden rounded-full bg-accent-green p-1.5 text-accent-green-foreground">
          <ArrowUpRight
            className="transition-transform duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] group-hover:rotate-45"
            size={14}
          />
        </span>
      </Link>
    </div>
  );
}
