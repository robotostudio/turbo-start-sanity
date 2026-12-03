"use client";

import { Button } from "@workspace/ui/components/button";
import { LoaderCircle } from "lucide-react";
import { useFormStatus } from "react-dom";

// The only client part of the newsletter block: `useFormStatus` needs a client
// component, so the rest of the block stays on the server.
export function SubscribeNewsletterButton() {
  const { pending } = useFormStatus();
  return (
    <Button
      aria-label={pending ? "Subscribing..." : "Subscribe to newsletter"}
      className="shrink-0 rounded-none px-5 py-2.5"
      disabled={pending}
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
      <span aria-live="polite" className="sr-only" role="status">
        {pending ? "Subscribing…" : ""}
      </span>
    </Button>
  );
}
