"use client";

import type { RichTextValue } from "@workspace/sanity-blocks/internal/rich-text";
import { RichText } from "@workspace/sanity-blocks/internal/rich-text";
import { cn } from "@workspace/tailwind-config/utils";
import { Plus } from "lucide-react";
import { useId } from "react";
import type { JSX, ReactNode } from "react";

export interface FaqItem {
  _key?: string | null;
  _id: string;
  richText?: RichTextValue;
  title?: string | null;
}

const DISCLOSURE_BASE_CLASS =
  "group border border-border bg-background px-4 transition-colors duration-150 has-[summary:focus-visible]:[outline:2px_dotted_var(--foreground)] has-[summary:focus-visible]:[outline-offset:-2px] motion-reduce:transition-none";

// `animation-duration-300`, not `duration-300`: the latter also sets
// `transition-duration`, which stretched the hover fade above to the entrance's
// 300ms while the code chip inside switched instantly.
export const DISCLOSURE_ANIMATION_CLASS =
  "fade-in slide-in-from-bottom-2 animate-in fill-mode-both animation-duration-300 ease-out motion-reduce:animate-none";

function Disclosure({
  animationDelay,
  children,
  defaultOpen,
  name,
  title,
}: Readonly<{
  animationDelay: string;
  children?: JSX.Element | null;
  defaultOpen: boolean;
  name: string;
  title: ReactNode;
}>) {
  return (
    <details
      className={cn(
        DISCLOSURE_BASE_CLASS,
        DISCLOSURE_ANIMATION_CLASS,
        // Open item is a settled surface: no hover wash, by design.
        "disclosure not-open:hover-surface open:border-transparent open:bg-zinc-100 dark:open:bg-zinc-900",
      )}
      name={name}
      open={defaultOpen}
      style={{ animationDelay }}
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2.5 py-4 outline-none [&::-webkit-details-marker]:hidden">
        <h3 className="text-lg leading-6 font-medium text-foreground">
          {title}
        </h3>
        <Plus className="pointer-events-none size-5 shrink-0 text-foreground transition-transform duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] group-open:rotate-45 motion-reduce:transition-none dark:text-accent-green" />
      </summary>
      {children ? (
        <div className="pb-4 text-muted-foreground">{children}</div>
      ) : null}
    </details>
  );
}

function FaqDisclosure({
  faq,
  ...props
}: Readonly<{
  animationDelay: string;
  defaultOpen: boolean;
  faq: FaqItem;
  name: string;
}>) {
  return (
    <Disclosure {...props} title={faq.title}>
      {(faq.richText?.length ?? 0) > 0 ? (
        <RichText className="body-text" richText={faq.richText} />
      ) : null}
    </Disclosure>
  );
}

export function FaqList({ faqs }: Readonly<{ faqs: FaqItem[] }>): JSX.Element {
  const name = useId();
  const defaultFaq = faqs.find((faq) => faq.title);

  return (
    <div className="grid content-start gap-4">
      {faqs.map((faq, index) => {
        if (!faq.title) {
          return null;
        }

        const itemId = faq._key ?? faq._id;

        return (
          <FaqDisclosure
            animationDelay={`${Math.min(index, 8) * 45}ms`}
            defaultOpen={faq === defaultFaq}
            faq={faq}
            key={`faq-${itemId}`}
            name={name}
          />
        );
      })}
    </div>
  );
}
