"use client";

import { Button } from "@workspace/ui/components/button";
import { LoaderCircle } from "lucide-react";
import { useFormStatus } from "react-dom";

// `useFormStatus` needs a client component. The form's result region, not
// this button, announces progress, so the block has one live region.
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
    </Button>
  );
}
