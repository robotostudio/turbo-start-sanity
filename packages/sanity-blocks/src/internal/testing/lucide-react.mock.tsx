import type { ComponentProps, JSX } from "react";

interface IconProps extends ComponentProps<"span"> {
  size?: number;
}

function iconStub(name: string) {
  function Icon({ size, ...props }: IconProps): JSX.Element {
    return <span data-icon={name} data-size={size} {...props} />;
  }

  return Icon;
}

// Every lucide icon imported anywhere under src/ needs a stub here: a missing
// one resolves to `undefined`, and React then fails the whole render with
// "Element type is invalid". lucide-mock-coverage.test.ts guards this list.
export const ArrowRight = iconStub("arrow-right");

export const ArrowUpRight = iconStub("arrow-up-right");

export const Check = iconStub("check");

export const ChevronDown = iconStub("chevron-down");

export const ChevronDownIcon = iconStub("chevron-down-icon");

export const ChevronRight = iconStub("chevron-right");

export const Columns2 = iconStub("columns-2");

export const Copy = iconStub("copy");

export const Facebook = iconStub("facebook");

export const Github = iconStub("github");

export const Image = iconStub("image");

export const Images = iconStub("images");

export const Instagram = iconStub("instagram");

export const LayoutGrid = iconStub("layout-grid");

export const Link = iconStub("link");

export const Linkedin = iconStub("linkedin");

export const LoaderCircle = iconStub("loader-circle");

export const Mail = iconStub("mail");

export const Menu = iconStub("menu");

export const MessageCircle = iconStub("message-circle");

export const Phone = iconStub("phone");

export const Plus = iconStub("plus");

export const Slack = iconStub("slack");

export const Star = iconStub("star");

export const Table = iconStub("table");

export const Text = iconStub("text");

export const TriangleAlert = iconStub("triangle-alert");

export const Users = iconStub("users");

export const X = iconStub("x");

export const Youtube = iconStub("youtube");

export const Play = iconStub("play");
