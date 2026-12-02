import type { ComponentProps, JSX } from "react";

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
