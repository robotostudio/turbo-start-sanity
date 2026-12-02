import type { ComponentProps, JSX, ReactNode } from "react";

interface DynamicIconProps extends ComponentProps<"span"> {
  fallback?: () => ReactNode;
  name?: string;
  size?: number;
}

export function DynamicIcon({
  name,
  size,
  fallback,
  ...props
}: DynamicIconProps): JSX.Element {
  return (
    <span
      data-fallback={fallback ? "true" : undefined}
      data-icon={name}
      data-size={size}
      {...props}
    />
  );
}
