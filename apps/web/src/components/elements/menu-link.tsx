import { SanityIcon } from "@workspace/sanity-blocks/internal/sanity-icon";
import Link from "next/link";
import type { JSX } from "react";

import type { MenuLinkProps } from "@/types";

export function MenuLink({
  name,
  href,
  description,
  icon,
  onClick,
}: Readonly<MenuLinkProps>): JSX.Element | null {
  if (!href) {
    return null;
  }

  return (
    <Link
      className="group focus-ring-inset flex items-start gap-3 rounded-none hover-surface p-3"
      href={href}
      onClick={onClick}
    >
      {icon && (
        <SanityIcon
          className="mt-0.5 size-4 shrink-0 text-muted-foreground"
          icon={icon}
        />
      )}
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
