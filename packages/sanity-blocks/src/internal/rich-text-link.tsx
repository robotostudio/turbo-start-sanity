import type { PortableTextMarkComponentProps } from "next-sanity";
import Link from "next/link";
import type { JSX } from "react";

import { NewTabNote } from "./new-tab-note";
import { sanitizeHref, showBrokenLinkHint } from "./safe-href";

/** The `customLink` mark def as `markDefsFragment` projects it. */
interface CustomLinkMark {
  _type: "customLink";
  href?: string | null;
  openInNewTab?: boolean | null;
}

/** A rich-text link: safe hrefs only, with a hint in a preview when dropped. */
export function RichTextLink({
  children,
  text,
  value,
}: PortableTextMarkComponentProps<CustomLinkMark>): JSX.Element {
  const safeHref = sanitizeHref(value?.href);
  const newTab = value?.openInNewTab === true;

  if (!safeHref) {
    if (!showBrokenLinkHint(value?.href, text)) {
      // oxlint-disable-next-line react/jsx-no-useless-fragment -- wraps the ReactNode children as the JSX.Element this mark returns.
      return <>{children}</>;
    }

    return (
      <span className="underline decoration-dotted underline-offset-2">
        Link Broken
      </span>
    );
  }

  return (
    // The anchor text is the accessible name. An `aria-label` here would
    // replace it with a raw URL, which is what a screen reader would then
    // read out in place of the words the author wrote.
    <Link
      className="underline decoration-dotted underline-offset-2"
      href={safeHref}
      prefetch={false}
      rel={newTab ? "noopener noreferrer" : undefined}
      target={newTab ? "_blank" : "_self"}
    >
      {children}
      {newTab ? <NewTabNote /> : null}
    </Link>
  );
}
