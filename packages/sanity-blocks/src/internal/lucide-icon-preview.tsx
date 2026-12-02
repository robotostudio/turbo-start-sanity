import { TriangleAlert } from "lucide-react";
import type { JSX } from "react";

export const lucideIconPreview = (icon?: string | null): JSX.Element => {
  if (!icon) {
    return <TriangleAlert size={24} />;
  }

  return <span>{icon.slice(0, 2).toUpperCase()}</span>;
};
