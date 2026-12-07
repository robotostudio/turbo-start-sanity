import { BlockEyebrow } from "@workspace/sanity-blocks/internal/block-eyebrow";
import type { RichTextValue } from "@workspace/sanity-blocks/internal/rich-text";
import { RichText } from "@workspace/sanity-blocks/internal/rich-text";
import type { SanityImageData } from "@workspace/sanity-blocks/internal/sanity-image";
import { SanityImage } from "@workspace/sanity-blocks/internal/sanity-image";
import { cn } from "@workspace/tailwind-config/utils";
import { useId } from "react";
import type { JSX } from "react";

import { SubscribeNewsletterForm } from "./subscribe-newsletter-form";
import type { NewsletterSignup } from "./subscribe-state";

export interface NewsletterTestimonial {
  authorImage?: SanityImageData | null;
  authorName?: string | null;
  authorRole?: string | null;
  eyebrow?: string | null;
  quote?: RichTextValue;
}

export interface SubscribeNewsletterProps {
  helperText?: RichTextValue;
  // The form with the server action that signs an email up. With no
  // newsletter provider: a note for an editor in Presentation, and nothing
  // for a visitor.
  signup?: NewsletterSignup;
  subTitle?: RichTextValue;
  testimonial?: NewsletterTestimonial | null;
  title?: string | null;
}

function TestimonialPanel({
  testimonial,
}: Readonly<{ testimonial: NewsletterTestimonial }>) {
  const { eyebrow, quote, authorImage, authorName, authorRole } = testimonial;

  return (
    <div className="bleed-x bg-grid-dots p-[var(--container-px,0.5rem)] text-zinc-800 lg:mx-0 lg:p-8 dark:text-zinc-50">
      <div className="flex h-full flex-col gap-12 bg-background p-8">
        <BlockEyebrow eyebrow={eyebrow} />
        <div className="flex flex-col gap-8">
          <RichText
            className="body-text text-muted-foreground [&_strong]:font-normal [&_strong]:text-foreground"
            richText={quote}
          />
          <div className="flex items-center gap-4">
            {authorImage?.id && (
              <div className="size-[42px] shrink-0 overflow-hidden">
                <SanityImage
                  className="h-full w-full rounded-none! object-cover"
                  height={42}
                  image={authorImage}
                  loading="lazy"
                  width={42}
                />
              </div>
            )}
            <div className="flex flex-col text-base leading-6">
              {authorName && (
                <span className="font-medium text-foreground" data-inline-edit>
                  {authorName}
                </span>
              )}
              {authorRole && (
                <span className="text-muted-foreground" data-inline-edit>
                  {authorRole}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Tells an editor why the preview has no form. Visitors never get it.
function SetupNote() {
  return (
    <p className="border border-dashed border-muted-foreground/40 px-4 py-3 text-sm leading-5 text-muted-foreground">
      Sign-up form hidden: set{" "}
      <code className="font-mono text-foreground">
        NEWSLETTER_SUBSCRIBE_URL
      </code>
    </p>
  );
}

function SubscribeHeading({
  subTitle,
  title,
}: Readonly<Pick<SubscribeNewsletterProps, "subTitle" | "title">>) {
  return (
    <div className="flex flex-col items-start gap-5">
      {title && (
        <h2
          className="max-w-none text-4xl leading-tight font-normal tracking-[-0.24px] text-balance text-foreground sm:text-5xl"
          data-inline-edit
        >
          {title}
        </h2>
      )}
      {subTitle && (
        <RichText
          className="max-w-[360px] body-text text-muted-foreground"
          richText={subTitle}
        />
      )}
    </div>
  );
}

/** The form, or the editor's setup note, and the helper text under it. */
function SubscribeSignup({
  helperText,
  signup,
}: Readonly<{ helperText?: RichTextValue; signup: NewsletterSignup }>) {
  const helperId = useId();

  if (signup.status === "hidden") {
    return null;
  }

  return (
    <div className="flex w-full flex-col items-start gap-3">
      {signup.status === "form" ? (
        <SubscribeNewsletterForm
          action={signup.action}
          helperId={helperText ? helperId : undefined}
        />
      ) : (
        <SetupNote />
      )}
      {helperText && (
        <div id={helperId}>
          <RichText
            className="text-sm leading-5 text-muted-foreground [&_a]:rounded-none [&_a]:font-medium [&_a]:text-foreground [&_a]:underline [&_a]:decoration-solid"
            richText={helperText}
          />
        </div>
      )}
    </div>
  );
}

// A cleared Sanity object is still truthy; only treat the testimonial as
// present when it actually carries content.
function hasContent(testimonial?: NewsletterTestimonial | null) {
  return Boolean(
    testimonial &&
    (testimonial.eyebrow ||
      testimonial.authorName ||
      testimonial.authorRole ||
      testimonial.authorImage?.id ||
      (Array.isArray(testimonial.quote) && testimonial.quote.length > 0)),
  );
}

const HIDDEN_SIGNUP: NewsletterSignup = { status: "hidden" };

export function SubscribeNewsletter({
  signup = HIDDEN_SIGNUP,
  title,
  subTitle,
  helperText,
  testimonial,
}: Readonly<SubscribeNewsletterProps>): JSX.Element {
  const hasTestimonialContent = hasContent(testimonial);

  return (
    <section className="block-section">
      <div className="container">
        <div
          className={cn(
            hasTestimonialContent &&
              "grid items-start gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] lg:items-stretch lg:gap-48",
          )}
        >
          <div className="flex max-w-3xl flex-col items-start gap-8 pb-12">
            <SubscribeHeading subTitle={subTitle} title={title} />
            <SubscribeSignup helperText={helperText} signup={signup} />
          </div>
          {hasTestimonialContent && testimonial && (
            <TestimonialPanel testimonial={testimonial} />
          )}
        </div>
      </div>
    </section>
  );
}
