"use client";

import { cn } from "@workspace/tailwind-config/utils";
import { useActionState, useId } from "react";
import type { JSX } from "react";

import { SubscribeNewsletterButton } from "./subscribe-newsletter-button";
import { HONEYPOT_FIELD, INITIAL_SUBSCRIBE_STATE } from "./subscribe-state";
import type { SubscribeAction, SubscribeState } from "./subscribe-state";

const MESSAGES = {
  success: "Thanks, you're subscribed.",
  "invalid-email": "Enter a valid email address.",
  failed: "Something went wrong. Please try again.",
  "rate-limited": "Too many tries in a short time. Please wait a minute.",
} as const;

const PENDING_MESSAGE = "Subscribing…";

function subscribeMessage(state: SubscribeState): string {
  if (state.status === "idle") {
    return "";
  }

  return state.status === "success" ? MESSAGES.success : MESSAGES[state.error];
}

// The block's only live region. Rendered from the first paint, so a screen
// reader is already watching it when the result arrives, and announces it.
// It reads "Subscribing…" while a submit is pending, so a retry that ends in
// the same message still changes the text and is announced again.
export function SubscribeResult({
  id,
  pending = false,
  state,
}: Readonly<{
  id: string;
  pending?: boolean;
  state: SubscribeState;
}>): JSX.Element {
  return (
    <p
      aria-live="polite"
      className={cn(
        "min-h-5 text-sm leading-5",
        // useActionState keeps the last state while a retry is pending, so
        // the pending text must not inherit the error's red.
        !pending && state.status === "error"
          ? "text-danger"
          : "text-foreground",
      )}
      id={id}
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a paragraph with role=status is the live region screen readers announce reliably; `<output>` is a form control.
      role="status"
    >
      {pending ? PENDING_MESSAGE : subscribeMessage(state)}
    </p>
  );
}

// Off screen and out of the tab order: only a bot fills it in.
function Honeypot() {
  return (
    <div aria-hidden="true" className="absolute -left-[9999px] size-px">
      <input
        autoComplete="off"
        defaultValue=""
        name={HONEYPOT_FIELD}
        tabIndex={-1}
        type="text"
      />
    </div>
  );
}

// The client part of the newsletter block: `useActionState` needs a client
// component. Without JavaScript the form still posts to the server action.
// `helperId` names the block's helper text, rendered outside this form, so a
// screen reader reads it with the input.
export function SubscribeNewsletterForm({
  action,
  helperId,
}: Readonly<{ action: SubscribeAction; helperId?: string }>): JSX.Element {
  const [state, formAction, pending] = useActionState(
    action,
    INITIAL_SUBSCRIBE_STATE,
  );

  const inputId = useId();
  const resultId = useId();
  const isInvalid = state.status === "error" && state.error === "invalid-email";

  return (
    <>
      <label
        className="text-sm leading-5 font-medium text-foreground"
        htmlFor={inputId}
      >
        Email address
      </label>
      <form
        action={formAction}
        className="relative flex w-full items-center gap-1.5 bg-muted py-1.5 pr-1.5 pl-4 has-[input:focus-visible]:[outline:2px_dotted_var(--foreground)] has-[input:focus-visible]:outline-offset-2"
      >
        <input
          aria-describedby={helperId ? `${resultId} ${helperId}` : resultId}
          aria-invalid={isInvalid || undefined}
          autoComplete="email"
          className="w-full min-w-0 flex-1 bg-transparent py-1.5 text-base text-foreground outline-none [--autofill-bg:var(--muted)] placeholder:text-muted-foreground focus-visible:ring-0 focus-visible:ring-offset-0"
          // React clears the form after each submit. Keep what was typed when
          // it was not accepted, so a typo can be fixed in place.
          defaultValue={state.status === "error" ? state.email : ""}
          id={inputId}
          inputMode="email"
          name="email"
          placeholder="Enter your email address"
          required
          spellCheck={false}
          type="email"
        />
        <Honeypot />
        <SubscribeNewsletterButton pending={pending} />
      </form>
      <SubscribeResult id={resultId} pending={pending} state={state} />
    </>
  );
}
