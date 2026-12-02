import { TriangleAlert } from "lucide-react";
import { DynamicIcon } from "lucide-react/dynamic";
import type { dynamicIconImports } from "lucide-react/dynamic";

export const lucideIconPreview = (icon: keyof typeof dynamicIconImports) => (
  <DynamicIcon
    name={icon}
    fallback={() => <TriangleAlert size={24} />}
    size={24}
  />
);
