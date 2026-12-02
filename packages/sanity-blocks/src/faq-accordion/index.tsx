"use client";

import { BlockEyebrow } from "@workspace/sanity-blocks/internal/block-eyebrow";
import type { RichTextValue } from "@workspace/sanity-blocks/internal/rich-text";
import { RichText } from "@workspace/sanity-blocks/internal/rich-text";
import { cn } from "@workspace/tailwind-config/utils";
import { ArrowRight, ArrowUpRight, Plus } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import type {
  ChangeEvent,
  MouseEvent as ReactMouseEvent,
  ReactNode,
  SubmitEvent,
  JSX,
} from "react";

const ASK_ENDPOINT = "/api/ask";

const ASK_MIN_LENGTH = 3;

const ASK_MAX_LENGTH = 500;

const ASK_EMPTY_ANSWER = "Sorry, I couldn't find an answer to that.";

const ASK_FALLBACK_ERROR = "Sorry, something went wrong. Please try again.";

export interface FaqItem {
  _key?: string | null;
  _id: string;
  richText?: RichTextValue;
  title?: string | null;
}

export interface FaqCategory {
  _key?: string | null;
  title?: string | null;
  faqs?: FaqItem[] | null;
}

export interface FaqLink {
  _key?: string | null;
  description?: string | null;
  href?: string | null;
  openInNewTab?: boolean | null;
  title?: string | null;
}

export interface FaqAccordionProps {
  _key?: string;
  categories?: FaqCategory[] | null;
  eyebrow?: string | null;
  link?: FaqLink | null;
  subtitle?: string | null;
  title?: string | null;
}

const DISCLOSURE_BASE_CLASS =
  "group border border-border bg-background px-4 transition-colors duration-150 has-[summary:focus-visible]:[outline:2px_dotted_var(--foreground)] has-[summary:focus-visible]:[outline-offset:-2px] motion-reduce:transition-none";

// `animation-duration-300`, not `duration-300`: the latter also sets
// `transition-duration`, which stretched the hover fade above to the entrance's
// 300ms while the code chip inside switched instantly.
const DISCLOSURE_ANIMATION_CLASS =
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

async function readErrorMessage(response: Response) {
  const contentType = response.headers.get("content-type");

  if (contentType?.includes("application/json") === true) {
    const body: unknown = await response.json();

    return body instanceof Object &&
      "error" in body &&
      // oxlint-disable-next-line roboto/no-runtime-typeof -- the I/O boundary: /api/ask's error body is unparsed JSON, and this package has no schema library to parse it with.
      typeof body.error === "string"
      ? body.error
      : ASK_FALLBACK_ERROR;
  }

  return (await response.text()) || ASK_FALLBACK_ERROR;
}

async function readTextStream(
  response: Response,
  onChunk: (chunk: string) => void,
) {
  if (!response.body) {
    onChunk(await response.text());

    return;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();

  for (;;) {
    // oxlint-disable-next-line eslint/no-await-in-loop -- a stream reader hands out chunks in order: each read waits for the one before.
    const { done, value } = await reader.read();

    if (done) {
      return;
    }

    onChunk(decoder.decode(value, { stream: true }));
  }
}

function askButtonLabel(showsAsk: boolean, expanded: boolean) {
  if (showsAsk) {
    return "Ask";
  }

  return expanded ? "Hide answer" : "Show answer";
}

interface ArrowDot {
  on: boolean;
  blinkDelay?: string;
}

const ARROW_DOTS: ArrowDot[] = [
  { on: false },
  { on: true, blinkDelay: "-960ms" },
  { on: false },
  { on: false, blinkDelay: "0ms" },
  { on: true },
  { on: true, blinkDelay: "-640ms" },
  { on: false },
  { on: true, blinkDelay: "-320ms" },
  { on: false },
];

function ArrowGlyph() {
  return (
    <span aria-hidden="true" className="grid grid-cols-3 gap-[2px]">
      {ARROW_DOTS.map((dot, index) => (
        <span
          className={cn(
            "size-[3px] rounded-full bg-current",
            dot.on ? "opacity-100" : "opacity-20",
            dot.blinkDelay &&
              "animate-[arrow-dot_1280ms_linear_infinite] motion-reduce:animate-none",
          )}
          // oxlint-disable-next-line react/no-array-index-key -- ARROW_DOTS is a fixed constant: its order never changes.
          key={index}
          style={
            dot.blinkDelay ? { animationDelay: dot.blinkDelay } : undefined
          }
        />
      ))}
    </span>
  );
}

function Thinking() {
  return (
    <span className="inline-flex items-center gap-2">
      <ArrowGlyph />
      {/* No pulse on the words: fading them to half opacity dropped them
          under 4.5:1. The glyph's blinking dots carry the motion. */}
      <span>Thinking...</span>
    </span>
  );
}

function AskAnswer({
  answer,
  error,
  isAsking,
}: Readonly<{ answer: string; error: string; isAsking: boolean }>) {
  if (error) {
    return <p>{error}</p>;
  }

  if (isAsking && !answer) {
    return <Thinking />;
  }

  return (
    <p className="whitespace-pre-wrap">
      {answer || (isAsking ? "" : ASK_EMPTY_ANSWER)}
    </p>
  );
}

// The toggle shows or hides the answer; otherwise it sends a new question.
function AskButton({
  answerId,
  disabled,
  expanded,
  isToggle,
}: Readonly<{
  answerId: string;
  disabled: boolean;
  expanded: boolean;
  isToggle: boolean;
}>) {
  const iconClass =
    "pointer-events-none size-5 text-foreground dark:text-accent-green";

  return (
    <button
      aria-controls={isToggle ? answerId : undefined}
      aria-expanded={isToggle ? expanded : undefined}
      aria-label={askButtonLabel(!isToggle, expanded)}
      className="focus-ring -my-2 -mr-2 shrink-0 rounded-none p-2 disabled:cursor-default disabled:opacity-40"
      disabled={disabled}
      type="submit"
    >
      {isToggle ? (
        <Plus
          className={cn(
            iconClass,
            "transition-transform duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] motion-reduce:transition-none",
            expanded && "rotate-45",
          )}
        />
      ) : (
        <ArrowRight className={iconClass} />
      )}
    </button>
  );
}

// A click on the row's padding focuses the input, as a click on the input would.
function focusInputFromPadding(
  event: ReactMouseEvent<HTMLDivElement>,
  form: HTMLFormElement | null,
  input: HTMLInputElement | null,
) {
  const onPadding =
    event.target === event.currentTarget || event.target === form;

  if (!(onPadding && input)) {
    return;
  }

  event.preventDefault();
  input.focus();
}

function AskItem({ animationDelay }: Readonly<{ animationDelay: string }>) {
  const answerId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  // Stops the request, and the billed stream behind it, when the row unmounts.
  useEffect(() => () => abortRef.current?.abort(), []);
  const [question, setQuestion] = useState("");
  const [asked, setAsked] = useState("");
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [isAsking, startAsking] = useTransition();

  const trimmed = question.trim();
  const hasAnswer = Boolean(asked);
  const expanded = open && hasAnswer;

  const isNewQuestion =
    trimmed !== asked &&
    trimmed.length >= ASK_MIN_LENGTH &&
    trimmed.length <= ASK_MAX_LENGTH;

  const isToggle = hasAnswer && !isNewQuestion;

  const ask = async (text: string, controller: AbortController) => {
    try {
      const response = await fetch(ASK_ENDPOINT, {
        body: JSON.stringify({ question: text }),
        headers: { "Content-Type": "application/json" },
        method: "POST",
        signal: controller.signal,
      });

      if (!response.ok) {
        setError(await readErrorMessage(response));

        return;
      }

      await readTextStream(response, (chunk) => {
        if (!controller.signal.aborted) {
          setAnswer((current) => current + chunk);
        }
      });
    } catch {
      if (!controller.signal.aborted) {
        setError(ASK_FALLBACK_ERROR);
      }
    }
  };

  const handleChange = (event: ChangeEvent<HTMLInputElement>) =>
    setQuestion(event.target.value);

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (isAsking) {
      return;
    }

    if (!isNewQuestion) {
      if (hasAnswer) {
        setOpen((current) => !current);
      }

      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    // Reset outside the transition so streamed chunks append to "".
    setAnswer("");
    setError("");
    setAsked(trimmed);
    setOpen(true);
    startAsking(async () => ask(trimmed, controller));
  };

  const handleClear = () => {
    abortRef.current?.abort();
    setQuestion("");
    setAsked("");
    setAnswer("");
    setError("");
    setOpen(false);
    inputRef.current?.focus();
  };

  return (
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- a pointer shortcut only: the input inside is already tabbable.
    <div
      className={cn(
        "cursor-text border border-border bg-background px-4 transition-colors duration-150 has-[input:focus-visible]:[outline:2px_dotted_var(--foreground)] has-[input:focus-visible]:[outline-offset:-2px] motion-reduce:transition-none",
        DISCLOSURE_ANIMATION_CLASS,
        expanded
          ? "border-transparent bg-zinc-100 dark:bg-zinc-900"
          : "hover-surface",
      )}
      onMouseDown={(event) =>
        focusInputFromPadding(event, formRef.current, inputRef.current)
      }
      style={{ animationDelay }}
    >
      <form
        className="flex items-center py-4"
        onSubmit={handleSubmit}
        ref={formRef}
      >
        <input
          aria-label="Ask your own question"
          autoComplete="off"
          className="w-0 min-w-0 flex-1 bg-transparent text-lg leading-6 font-medium text-foreground outline-none placeholder:font-normal placeholder:text-muted-foreground"
          enterKeyHint="send"
          maxLength={ASK_MAX_LENGTH}
          name="question"
          onChange={handleChange}
          placeholder="Can't find it? Type your own question here…"
          ref={inputRef}
          value={question}
        />
        {question || hasAnswer ? (
          <>
            <button
              className="focus-ring -my-2 shrink-0 rounded-none px-2 py-2 text-base leading-5 tracking-[0.28px] text-muted-foreground transition-colors duration-150 hover:text-foreground"
              onClick={handleClear}
              type="button"
            >
              Clear
            </button>
            <span
              aria-hidden="true"
              className="mx-1.5 h-5 w-px shrink-0 bg-muted-foreground/50"
            />
          </>
        ) : null}

        {trimmed || hasAnswer ? (
          <AskButton
            answerId={answerId}
            disabled={isAsking || !(isNewQuestion || hasAnswer)}
            expanded={expanded}
            isToggle={isToggle}
          />
        ) : null}
      </form>
      <div
        aria-busy={isAsking}
        aria-live="polite"
        className={cn(
          "grid transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] motion-reduce:transition-none",
          expanded ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
        id={answerId}
        inert={!expanded}
      >
        <div className="overflow-hidden">
          {hasAnswer ? (
            <div className="pb-4 body-text text-muted-foreground">
              <AskAnswer answer={answer} error={error} isAsking={isAsking} />
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function FaqList({ faqs }: Readonly<{ faqs: FaqItem[] }>) {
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

function CategoryTabs({
  categories,
  activeIndex,
  onSelect,
}: Readonly<{
  categories: FaqCategory[];
  activeIndex: number;
  onSelect: (index: number) => void;
}>) {
  return (
    <div className="flex h-full min-w-0 flex-col gap-6">
      <ul className="grid gap-1">
        {categories.map((category, index) => {
          const isActive = index === activeIndex;
          const number = String(index + 1).padStart(2, "0");

          return (
            <li key={`faq-category-${category._key ?? index}`}>
              <button
                aria-pressed={isActive}
                className="focus-ring group flex w-full items-center gap-2 rounded-none px-1 py-0.5 text-left"
                onClick={() => onSelect(index)}
                type="button"
              >
                <span
                  className={cn(
                    "shrink-0 px-1 py-px font-mono text-sm leading-5 font-light tracking-[0.28px] uppercase",
                    isActive
                      ? "bg-accent-green text-accent-green-foreground"
                      : "text-muted-foreground group-hover:bg-foreground group-hover:text-background",
                  )}
                >
                  {number}
                </span>
                <span
                  className={cn(
                    "font-mono text-sm leading-5 font-light tracking-[0.28px] uppercase",
                    isActive
                      ? "text-zinc-900 dark:text-zinc-100"
                      : "text-muted-foreground group-hover:text-foreground",
                  )}
                >
                  {category.title}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <div
        aria-hidden="true"
        className="hidden w-full max-w-[149px] flex-1 bg-grid-dots text-zinc-800 lg:block dark:text-zinc-50"
      />
    </div>
  );
}

function FaqHeader({
  eyebrow,
  title,
  subtitle,
}: Readonly<Pick<FaqAccordionProps, "eyebrow" | "title" | "subtitle">>) {
  return (
    <div className="flex flex-col items-start gap-6">
      <BlockEyebrow eyebrow={eyebrow} />
      {(title || subtitle) && (
        <div className="flex flex-col gap-5">
          {title && (
            <h2
              className="text-4xl leading-tight font-normal tracking-[-0.24px] text-foreground md:text-5xl"
              data-inline-edit
            >
              {title}
            </h2>
          )}
          {subtitle && (
            <p
              className="max-w-xl body-text text-muted-foreground"
              data-inline-edit
            >
              {subtitle}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function FaqContactLink({ link }: Readonly<{ link: FaqLink }>) {
  if (!(link.href && (link.description || link.title))) {
    return null;
  }

  const newTab = link.openInNewTab === true;

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {link.title && (
        <p className="text-base text-muted-foreground" data-inline-edit>
          {link.title}
        </p>
      )}
      <Link
        aria-label={link.description || link.title || "Learn more"}
        className="focus-ring group inline-flex items-center gap-2 rounded-full py-1.5 pr-1.5 pl-1 focus-visible:outline-offset-0!"
        href={link.href}
        rel={newTab ? "noopener noreferrer" : undefined}
        target={newTab ? "_blank" : "_self"}
      >
        {link.description && (
          <p className="text-base leading-7 font-normal text-foreground">
            {link.description}
          </p>
        )}
        <span className="flex items-center justify-center overflow-hidden rounded-full bg-accent-green p-1.5 text-accent-green-foreground">
          <ArrowUpRight
            className="transition-transform duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] group-hover:rotate-45"
            size={14}
          />
        </span>
      </Link>
    </div>
  );
}

export function FaqAccordion({
  _key,
  categories,
  eyebrow,
  title,
  subtitle,
  link,
}: Readonly<FaqAccordionProps>): JSX.Element {
  const [activeIndex, setActiveIndex] = useState(0);

  const validCategories = (categories ?? []).filter(
    (category) => category.faqs?.some((faq) => faq.title) === true,
  );

  const hasCategories = validCategories.length > 0;

  const boundedIndex = hasCategories
    ? Math.min(activeIndex, validCategories.length - 1)
    : 0;

  const activeCategory = validCategories[boundedIndex];
  const activeFaqs = activeCategory?.faqs ?? [];
  // Remounts FaqList per category so the default-open item resets.
  const accordionKey = `faq-${_key}-${activeCategory?._key ?? boundedIndex}`;

  return (
    <section className="block-section" id="faq">
      <div className="container">
        <FaqHeader eyebrow={eyebrow} subtitle={subtitle} title={title} />

        <div className="mt-12 flex flex-col gap-6 lg:mt-16">
          <div
            className={cn(
              "grid grid-cols-1 items-stretch gap-10 lg:gap-16",
              hasCategories && "lg:grid-cols-[minmax(0,12rem)_1fr]",
            )}
          >
            {hasCategories && (
              <CategoryTabs
                activeIndex={boundedIndex}
                categories={validCategories}
                onSelect={setActiveIndex}
              />
            )}

            <div className="flex min-w-0 flex-col gap-6">
              <div className="grid content-start gap-4">
                <FaqList faqs={activeFaqs} key={accordionKey} />
                <AskItem
                  animationDelay={`${Math.min(activeFaqs.length, 8) * 45}ms`}
                />
              </div>
              {link && <FaqContactLink link={link} />}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
