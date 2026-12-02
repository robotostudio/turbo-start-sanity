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

const FallbackIcon = () => <TriangleAlert size={ICON_SIZE} />;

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
      name={icon as IconName}
      size={ICON_SIZE}
    />
  );
}
