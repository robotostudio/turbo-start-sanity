import { NewTabNote } from "@workspace/sanity-blocks/internal/new-tab-note";
import { withSafeHrefs } from "@workspace/sanity-blocks/internal/safe-href";
import type { QueryFooterDataResult } from "@workspace/sanity/types";
import Link from "next/link";
import type { JSX } from "react";

type FooterColumn = NonNullable<
  NonNullable<QueryFooterDataResult>["columns"]
>[number];

/** The link columns, each a title over its links. */
export function FooterColumns({
  columns,
}: Readonly<{ columns: FooterColumn[] }>): JSX.Element {
  return (
    <div className="grid w-full grid-cols-2 gap-x-8 gap-y-10 sm:grid-cols-4 sm:gap-14 lg:w-auto">
      {columns.map((column) => {
        // A link with no safe target is skipped, not shipped as "#", and a
        // column left with no title or no links is dropped.
        const links = withSafeHrefs(column.links);

        if (!column.title || links.length === 0) {
          return null;
        }

        return (
          <div key={column._key}>
            <h3 className="mb-2 font-mono text-sm font-light tracking-[0.28px] text-accent-green-foreground/70 uppercase">
              {column.title}
            </h3>
            <ul className="space-y-1 text-sm leading-6 text-accent-green-foreground">
              {links.map((link) => (
                <li key={link._key}>
                  <Link
                    className="link-underline focus-ring rounded-sm outline-accent-green-foreground! after:-bottom-0.5! after:transition-none!"
                    href={link.href}
                    rel={
                      link.openInNewTab === true
                        ? "noopener noreferrer"
                        : undefined
                    }
                    target={link.openInNewTab === true ? "_blank" : undefined}
                  >
                    {link.name}
                    {link.openInNewTab === true ? <NewTabNote /> : null}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
