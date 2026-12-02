import { cn } from "@workspace/tailwind-config/utils";
import { TriangleAlert } from "lucide-react";
import { DynamicIcon } from "lucide-react/dynamic";
import type { IconName } from "lucide-react/dynamic";
import type { ComponentProps, JSX } from "react";

type IconProps = Omit<ComponentProps<"svg">, "src"> & {
  icon?: string | null;
  alt?: string;
};

const ICON_SIZE = 24;

function FallbackIcon() {
  return <TriangleAlert size={ICON_SIZE} />;
}

export function SanityIcon({
  icon,
  className,
  alt,
  ...props
}: Readonly<IconProps>): JSX.Element | null {
  if (!icon) {
    return null;
  }

  return (
    <DynamicIcon
      {...props}
      aria-hidden={alt ? undefined : true}
      aria-label={alt || undefined}
      role={alt ? "img" : undefined}
      className={cn("flex size-12 items-center justify-center", className)}
      fallback={FallbackIcon}
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- SAFETY: the lucide-icon field stores a lucide name, and DynamicIcon renders `fallback` for one it does not know.
      name={icon as IconName}
      size={ICON_SIZE}
    />
  );
}
