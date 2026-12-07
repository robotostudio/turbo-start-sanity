import { sanitizeHref } from "@workspace/sanity-blocks/internal/safe-href";
import Link from "next/link";
import type { JSX } from "react";

import type { MenuLinkProps } from "@/types";

export function MenuLink({
  name,
  href: rawHref,
  description,
  icon,
  onClick,
}: Readonly<MenuLinkProps>): JSX.Element | null {
  const href = sanitizeHref(rawHref);

  if (!href) {
    return null;
  }

  return (
    <Link
      className="group focus-ring-inset flex items-start gap-3 rounded-none hover-surface p-3"
      href={href}
      onClick={onClick}
    >
      {icon}
      <div className="grid gap-1">
        <div className="leading-none font-medium text-foreground">{name}</div>
        {description && (
          <div className="line-clamp-2 text-sm text-muted-foreground">
            {description}
          </div>
        )}
      </div>
    </Link>
  );
}
