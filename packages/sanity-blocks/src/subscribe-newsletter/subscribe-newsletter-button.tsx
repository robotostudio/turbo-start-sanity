"use client";

import { Button } from "@workspace/ui/components/button";
import { LoaderCircle } from "lucide-react";
import type { JSX, MouseEvent } from "react";

// `aria-disabled`, never `disabled`: the browser moves focus off a focused
// control that becomes disabled, so a keyboard user would land back on
// <body>. Clicks (and Enter in the field, which clicks this button) are
// ignored instead while a submit is pending. The form's result region, not
// this button, announces progress, so the block has one live region.
export function SubscribeNewsletterButton({
  pending,
}: Readonly<{ pending: boolean }>): JSX.Element {
  return (
    <Button
      aria-disabled={pending || undefined}
      aria-label={pending ? "Subscribing…" : "Subscribe to newsletter"}
      // Matches the old disabled look: no hover swap or press scale.
      className="shrink-0 rounded-none px-5 py-2.5 aria-disabled:cursor-not-allowed aria-disabled:opacity-50 aria-disabled:hover:bg-accent-green aria-disabled:hover:text-accent-green-foreground aria-disabled:active:scale-100"
      onClick={(event: MouseEvent<HTMLButtonElement>) => {
        if (pending) {
          event.preventDefault();
        }
      }}
      size="sm"
      type="submit"
      variant="secondary"
    >
      {pending ? (
        <LoaderCircle
          aria-hidden="true"
          className="animate-spin"
          size={16}
          strokeWidth={2}
        />
      ) : (
        "Subscribe"
      )}
    </Button>
  );
}
