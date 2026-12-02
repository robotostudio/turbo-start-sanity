import { TriangleAlert } from "lucide-react";
import type { JSX } from "react";

/** A block's icon name, or a warning mark when it has none. */
export function IconBadge({ name }: { name?: string | null }): JSX.Element {
  if (!name) {
    return <TriangleAlert size={16} />;
  }

  return <span>{name}</span>;
}
