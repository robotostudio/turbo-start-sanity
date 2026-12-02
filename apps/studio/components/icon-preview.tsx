import { TriangleAlert } from "lucide-react";
import { DynamicIcon } from "lucide-react/dynamic";
import type { IconName } from "lucide-react/dynamic";
import type { JSX } from "react";

export const lucideIconPreview = (icon?: IconName): JSX.Element =>
  icon ? (
    <DynamicIcon
      name={icon}
      fallback={() => <TriangleAlert size={24} />}
      size={24}
    />
  ) : (
    <TriangleAlert size={24} />
  );
