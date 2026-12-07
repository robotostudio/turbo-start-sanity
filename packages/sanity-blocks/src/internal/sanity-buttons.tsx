import { cn } from "@workspace/tailwind-config/utils";
import { Button } from "@workspace/ui/components/button";
import Link from "next/link";
import type { ComponentProps, JSX } from "react";

import { NewTabNote } from "./new-tab-note";
import { sanitizeHref, showBrokenLinkHint } from "./safe-href";

export interface ButtonProps {
  _key?: string | null;
  text?: string | null;
  variant?: string | null;
  href?: string | null;
  openInNewTab?: boolean | null;
}

type ButtonVariant = ComponentProps<typeof Button>["variant"];

interface SanityButtonsProps {
  buttons?: ButtonProps[] | null;
  className?: string;
  buttonClassName?: string;
  size?: "sm" | "lg" | "default" | "icon" | null;
}

interface SanityButtonRenderProps {
  text?: string | null;
  href?: string | null;
  variant?: Exclude<ButtonVariant, null | undefined>;
  openInNewTab?: boolean | null;
  className?: string;
  size?: SanityButtonsProps["size"];
}

const VALID_VARIANTS = [
  "default",
  "destructive",
  "outline",
  "secondary",
  "ghost",
  "link",
] as const;

function isValidVariant(
  v: string | null | undefined,
): v is Exclude<ButtonVariant, null | undefined> {
  return VALID_VARIANTS.some((variant) => variant === v);
}

function SanityButton({
  text,
  href,
  variant = "default",
  openInNewTab,
  className,
  size,
}: Readonly<SanityButtonRenderProps>) {
  const safeHref = sanitizeHref(href);

  if (!safeHref) {
    if (showBrokenLinkHint(href, text)) {
      return <Button>Link Broken</Button>;
    }

    // Plain words, not a button, but still in the caller's type and size.
    // `data-variant="outline"` picks up the ink callers give outline buttons
    // (the navbar's adapts to the hero behind it); a span has no border.
    return text ? (
      <span
        className={cn("inline-flex items-center", className)}
        data-variant="outline"
      >
        {text}
      </span>
    ) : null;
  }

  const newTab = openInNewTab === true;

  return (
    <Button
      asChild
      className={cn("rounded-full", className)}
      size={size || "default"}
      variant={variant}
    >
      <Link
        href={safeHref}
        prefetch
        rel={newTab ? "noopener noreferrer" : undefined}
        target={newTab ? "_blank" : "_self"}
      >
        {text}
        {newTab ? <NewTabNote /> : null}
      </Link>
    </Button>
  );
}

export function SanityButtons({
  buttons,
  className,
  buttonClassName,
  size = "default",
}: Readonly<SanityButtonsProps>): JSX.Element | null {
  if (!buttons || buttons.length === 0) {
    return null;
  }

  return (
    <div className={cn("flex flex-col gap-4 sm:flex-row", className)}>
      {buttons.map((button, index) => (
        <SanityButton
          className={buttonClassName}
          href={button.href}
          key={button._key || `button-${index}`}
          openInNewTab={button.openInNewTab}
          size={size}
          text={button.text}
          variant={isValidVariant(button.variant) ? button.variant : "default"}
        />
      ))}
    </div>
  );
}
