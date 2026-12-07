"use client";

import { cn } from "@workspace/tailwind-config/utils";
import { ArrowRight, Plus } from "lucide-react";
import { useId } from "react";
import type { MouseEvent as ReactMouseEvent, JSX } from "react";

import { DISCLOSURE_ANIMATION_CLASS } from "./faq-list";
import { ASK_MAX_LENGTH, useAsk } from "./use-ask";
import type { AskState } from "./use-ask";

const ASK_EMPTY_ANSWER = "Sorry, I couldn't find an answer to that.";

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
      <span>Thinking…</span>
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

/** The Clear button and the rule after it, shown once there is text. */
function AskClear({ onClear }: Readonly<{ onClear: () => void }>) {
  return (
    <>
      <button
        className="focus-ring -my-2 shrink-0 rounded-none px-2 py-2 text-base leading-5 tracking-[0.28px] text-muted-foreground transition-colors duration-150 hover:text-foreground"
        onClick={onClear}
        type="button"
      >
        Clear
      </button>
      <span
        aria-hidden="true"
        className="mx-1.5 h-5 w-px shrink-0 bg-muted-foreground/50"
      />
    </>
  );
}

/** The question form: the input, Clear, and the ask or toggle button. */
function AskForm({
  ask,
  inputId,
}: Readonly<{ ask: AskState; inputId: string }>) {
  const {
    answerId,
    expanded,
    formRef,
    handleChange,
    handleClear,
    handleSubmit,
    hasAnswer,
    inputRef,
    isAsking,
    isNewQuestion,
    isToggle,
    question,
    trimmed,
  } = ask;

  return (
    <form
      className="flex items-center pt-1 pb-4"
      onSubmit={handleSubmit}
      ref={formRef}
    >
      <input
        autoComplete="off"
        id={inputId}
        className="w-0 min-w-0 flex-1 bg-transparent text-lg leading-6 font-medium text-foreground outline-none placeholder:font-normal placeholder:text-muted-foreground"
        enterKeyHint="send"
        maxLength={ASK_MAX_LENGTH}
        name="question"
        onChange={handleChange}
        placeholder="Can't find it? Type your own question here…"
        ref={inputRef}
        value={question}
      />
      {question || hasAnswer ? <AskClear onClear={handleClear} /> : null}

      {trimmed || hasAnswer ? (
        <AskButton
          answerId={answerId}
          disabled={isAsking || !(isNewQuestion || hasAnswer)}
          expanded={expanded}
          isToggle={isToggle}
        />
      ) : null}
    </form>
  );
}

/** The answer under the form, folded away until there is one to show. */
function AskAnswerPanel({ ask }: Readonly<{ ask: AskState }>) {
  const { answer, answerId, error, expanded, hasAnswer, isAsking } = ask;

  return (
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
  );
}

export function AskItem({
  animationDelay,
}: Readonly<{ animationDelay: string }>): JSX.Element {
  const ask = useAsk();
  const inputId = useId();
  const { expanded, formRef, inputRef } = ask;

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
      {/* Visible, so the prompt stays once the placeholder is typed over. */}
      <label
        className="block pt-4 font-mono text-sm leading-5 font-light tracking-[0.28px] text-muted-foreground uppercase"
        htmlFor={inputId}
      >
        Ask your own question
      </label>
      <AskForm ask={ask} inputId={inputId} />
      <AskAnswerPanel ask={ask} />
    </div>
  );
}
