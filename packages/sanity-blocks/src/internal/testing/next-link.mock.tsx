import type { ComponentProps, JSX } from "react";

// oxlint-disable-next-line import/no-default-export -- stands in for next/link through the vitest alias, and next/link's Link is its default export
export default function Link({
  href,
  children,
  ...props
}: ComponentProps<"a"> & { href?: string }): JSX.Element {
  return (
    <a href={href} {...props}>
      {children}
    </a>
  );
}
