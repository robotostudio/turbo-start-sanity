import { sanitizeHref } from "@workspace/sanity-blocks/internal/safe-href";
import Link from "next/link";

import type { MenuLinkProps } from "@/types";

export function MenuLink({
  name,
  href: rawHref,
  description,
  icon,
  onClick,
}: Readonly<MenuLinkProps>) {
  const href = sanitizeHref(rawHref);
  if (!href) return null;

  return (
    <Link
      className="hover-surface group flex items-start gap-3 rounded-none p-3 focus-ring-inset"
      href={href}
      onClick={onClick}
    >
      {icon}
      <div className="grid gap-1">
        <div className="font-medium text-foreground leading-none">{name}</div>
        {description && (
          <div className="line-clamp-2 text-muted-foreground text-sm">
            {description}
          </div>
        )}
      </div>
    </Link>
  );
}
