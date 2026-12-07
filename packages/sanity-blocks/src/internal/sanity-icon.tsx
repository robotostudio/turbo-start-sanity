// Server only: the lucide namespace below holds every icon, so a client
// component that imported this file would ship all of them. `server-only`
// turns that import into a build error. A client caller takes a
// `<SanityIcon />` rendered by its server parent as a prop instead (see the
// mobile menu's `menuLinkIcons`).
// oxlint-disable-next-line import/no-unassigned-import -- imported for its side effect: a client import of this file fails the build.
import "server-only";
import { cn } from "@workspace/tailwind-config/utils";
import * as lucide from "lucide-react";
import { stegaClean } from "next-sanity";
import type { ComponentProps, ComponentType, JSX } from "react";

type IconProps = Omit<ComponentProps<"svg">, "src"> & {
  icon?: string | null;
  alt?: string;
};

type LucideComponent = ComponentType<
  ComponentProps<"svg"> & { size?: number }
> & { displayName?: string };

const ICON_SIZE = 24;

// The shape of every name the Studio picker stores.
const KEBAB_CASE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;

// SAFETY: every capitalised lucide export is a component or undefined; resolveIcon checks `displayName` before it renders one.
// oxlint-disable-next-line roboto/no-chained-type-assertions, typescript/no-unsafe-type-assertion -- a module namespace has no index signature, so reading it by a computed name needs this cast.
const LUCIDE_EXPORTS = lucide as unknown as Record<
  string,
  LucideComponent | undefined
>;

// Lucide exports each kebab-case name, aliases too, as its PascalCase form:
// "alarm-check" is `AlarmCheck`, "grid-2x2" is `Grid2x2`. `iconNames` would be
// the exact list, but it ships in a "use client" module, which a Server
// Component receives as a client reference rather than the array.
function toExportName(name: string) {
  return name
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("");
}

// Every icon export carries a `displayName`; the two other capitalised
// exports, the bare `Icon` base and `LucideProvider`, do not. An unknown name
// gets the warning triangle, as it did before icons resolved on the server,
// so a broken value stays visible on the page.
function resolveIcon(name: string): LucideComponent {
  const component = KEBAB_CASE.test(name)
    ? LUCIDE_EXPORTS[toExportName(name)]
    : undefined;

  return (component?.displayName || "").length > 0 && component
    ? component
    : lucide.TriangleAlert;
}

export function SanityIcon({
  icon,
  className,
  alt,
  ...props
}: Readonly<IconProps>): JSX.Element | null {
  // Draft previews encode the edit link into strings as invisible characters,
  // which would otherwise turn every icon name into an unknown one.
  const name = stegaClean(icon);

  if (!name) {
    return null;
  }

  const Icon = resolveIcon(name);

  return (
    // oxlint-disable-next-line react/static-components -- resolveIcon returns a module-level lucide export, never a component made here.
    <Icon
      {...props}
      aria-hidden={alt ? undefined : true}
      aria-label={alt || undefined}
      className={cn("flex size-12 items-center justify-center", className)}
      role={alt ? "img" : undefined}
      size={ICON_SIZE}
    />
  );
}
