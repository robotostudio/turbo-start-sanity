import { TriangleAlert } from "lucide-react";
import { createElement } from "react";
import type { ReactNode, JSX } from "react";

import { isSafeHref } from "./safe-href";

export interface SlugValue {
  current?: string | null;
}

export interface ReferenceValue {
  slug?: SlugValue | null;
}

export interface CustomUrlValue {
  external?: string | null;
  internal?: ReferenceValue | null;
  openInNewTab?: boolean | null;
  type?: string | null;
}

export interface ButtonValue {
  _key?: string | null;
  text?: string | null;
  url?: CustomUrlValue | null;
  variant?: string | null;
}

export interface PortableTextSpan {
  _type?: string;
  text?: string | null;
}

export interface PortableTextBlock {
  _key?: string | null;
  _type?: string;
  alt?: string | null;
  caption?: string | null;
  children?: PortableTextSpan[] | null;
  style?: string | null;
}

export type PortableTextValue = PortableTextBlock[] | null | undefined;

// oxlint-disable-next-line react/only-export-components -- rendering.test.tsx imports it from this module (package export ./internal/rendering); a move breaks that import.
export const getHref = (url?: CustomUrlValue | null): string | undefined => {
  if (!url) {
    return undefined;
  }

  if (url.type === "internal") {
    const slug = url.internal?.slug?.current;

    return slug ? `/${slug.replace(/^\/+/u, "")}` : undefined;
  }

  const external = url.external?.trim();

  if (!external) {
    return undefined;
  }

  return isSafeHref(external) ? external : undefined;
};

// oxlint-disable-next-line react/only-export-components -- rendering.test.tsx imports it from this module (package export ./internal/rendering); a move breaks that import.
export const portableTextToPlainText = (value?: PortableTextValue): string =>
  (value ?? [])
    .map((block) => {
      if (block._type === "image") {
        const captionTrim = (block.caption || "").trim();

        return captionTrim || (block.alt || "").trim() || "";
      }

      return (block.children ?? [])
        .map((child) => child.text || "")
        .join("")
        .trim();
    })
    .filter(Boolean)
    .join(" ");

// oxlint-disable-next-line react/only-export-components -- rendering.test.tsx imports it from this module (package export ./internal/rendering); a move breaks that import.
export const renderPortableText = (
  value?: PortableTextValue,
): (JSX.Element | null)[] =>
  (value ?? []).map((block, index) => {
    const key = block._key || `block-${index}`;

    if (block._type === "image") {
      const captionTrim = (block.caption || "").trim();
      const text = captionTrim || (block.alt || "").trim() || null;

      return text ? <p key={key}>{text}</p> : null;
    }

    const text = (block.children ?? [])
      .map((child) => child.text || "")
      .join("")
      .trim();

    if (!text) {
      return null;
    }

    const style = block.style || "normal";
    const tag = /^h[2-6]$/u.test(style) ? style : "p";

    return createElement(tag, { key }, text);
  });

// oxlint-disable-next-line react/only-export-components -- rendering.test.tsx imports it from this module (package export ./internal/rendering); a move breaks that import.
export const renderButtons = (
  buttons?: ButtonValue[] | null,
): JSX.Element | null => {
  if (!buttons || buttons.length === 0) {
    return null;
  }

  return (
    <ul>
      {buttons.map((button, index) => {
        const href = getHref(button.url);
        const text = button.text?.trim() || href;
        const newTab = button.url?.openInNewTab === true;

        if (!text) {
          return null;
        }

        return (
          <li key={button._key || `button-${index}`}>
            {href ? (
              <a
                href={href}
                rel={newTab ? "noopener noreferrer" : undefined}
                target={newTab ? "_blank" : undefined}
              >
                {text}
              </a>
            ) : (
              <span>{text}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
};

export function IconBadge({ name }: { name?: string | null }): JSX.Element {
  if (!name) {
    return <TriangleAlert size={16} />;
  }

  return <span>{name}</span>;
}

// oxlint-disable-next-line react/only-export-components -- rendering.test.tsx imports it from this module (package export ./internal/rendering); a move breaks that import.
export const renderOptionalHeading = (
  content: string | null | undefined,
  tag: "h2" | "h3" | "p",
): ReactNode => {
  const normalized = content?.trim();

  if (!normalized) {
    return null;
  }

  if (tag === "h2") {
    return <h2>{normalized}</h2>;
  }

  if (tag === "h3") {
    return <h3>{normalized}</h3>;
  }

  return <p>{normalized}</p>;
};
