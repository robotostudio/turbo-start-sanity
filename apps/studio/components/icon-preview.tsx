import { TriangleAlert } from "lucide-react";
import { DynamicIcon } from "lucide-react/dynamic";
import type { dynamicIconImports } from "lucide-react/dynamic";
import type { JSX } from "react";

export const lucideIconPreview = (
  icon: keyof typeof dynamicIconImports,
): JSX.Element => (
  <DynamicIcon
    name={icon}
    fallback={() => <TriangleAlert size={24} />}
    size={24}
  />
);
