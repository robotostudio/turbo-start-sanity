"use client";

import { Button } from "@workspace/ui/components/button";
import type { JSX } from "react";

import { MAIN_CONTENT_ID } from "@/components/skip-link";

export default function ErrorPage({
  retry,
}: {
  retry: () => void;
}): JSX.Element {
  return (
    <main
      className="flex min-h-[calc(100svh-4rem)] scroll-mt-16 flex-col items-center justify-center px-6 py-24"
      id={MAIN_CONTENT_ID}
    >
      <div className="grid w-full max-w-2xl justify-items-center gap-8 text-center">
        <div className="inline-flex items-center gap-2.5 border border-border px-3 py-1.5 font-mono text-sm font-light tracking-[0.28px] text-foreground uppercase">
          <span className="size-2 shrink-0 rounded-[1px] bg-danger" />
          <span>Error</span>
        </div>

        <h1 className="max-w-2xl text-4xl font-normal tracking-tight text-balance text-foreground sm:text-5xl">
          Something went wrong loading this page.
        </h1>

        <p className="max-w-xl text-lg text-pretty text-muted-foreground">
          Try again, or go back to the home page.
        </p>

        <div className="flex flex-wrap justify-center gap-3">
          <Button
            className="h-9 rounded-full px-4 font-mono text-sm font-normal tracking-wide uppercase"
            onClick={retry}
            size="sm"
            type="button"
            variant="secondary"
          >
            Try again
          </Button>
          <Button
            asChild
            className="h-9 rounded-full px-4 font-mono text-sm font-normal tracking-wide uppercase"
            size="sm"
            variant="outline"
          >
            {/* oxlint-disable-next-line nextjs/no-html-link-for-pages -- a full page load on purpose: it leaves the errored client state behind, which a client-side Link would keep */}
            <a href="/">Return home</a>
          </Button>
        </div>
      </div>
    </main>
  );
}
