"use client";

import { CopyIcon } from "@workspace/sanity-blocks/internal/icons";
import {
  COPY_STATUS_CLASS,
  SWAP_HIDDEN,
  SWAP_LAYER,
  SWAP_SHOWN,
  SWAP_TEXT_HIDDEN,
  SWAP_TEXT_SHOWN,
  useCopyToClipboard,
} from "@workspace/sanity-blocks/internal/use-copy";
import type { CopyStatus } from "@workspace/sanity-blocks/internal/use-copy";
import { cn } from "@workspace/tailwind-config/utils";
import { Check, Loader2, X } from "lucide-react";
import type { JSX } from "react";
import { useCallback } from "react";

const LABELS: Record<CopyStatus, string> = {
  idle: "Copy as markdown",
  loading: "Copying…",
  copied: "Copied",
  error: "Copy failed",
};

const STATUS_ICONS = {
  idle: CopyIcon,
  loading: Loader2,
  copied: Check,
  error: X,
} as const;

const STATUSES = [
  "idle",
  "loading",
  "copied",
  "error",
] as const satisfies readonly CopyStatus[];

/** A page's Markdown is one small document; past this, the copy fails. */
const FETCH_TIMEOUT_MS = 10_000;

/** Every page is also served as Markdown at its `.md` path. */
function markdownPath(pathname: string): string {
  return pathname === "/" ? "/index.md" : `${pathname}.md`;
}

/** One icon per status, stacked; only the current one shows. */
function StatusIcons({ status }: Readonly<{ status: CopyStatus }>) {
  return (
    <span
      aria-hidden="true"
      className="grid size-4.5 flex-none place-items-center"
    >
      {STATUSES.map((s) => {
        const Icon = STATUS_ICONS[s];
        const active = s === status;

        return (
          <Icon
            className={cn(
              SWAP_LAYER,
              "size-4.5",
              active ? SWAP_SHOWN : SWAP_HIDDEN,
              active &&
                s === "loading" &&
                "animate-spin motion-reduce:animate-none",
            )}
            key={s}
          />
        );
      })}
    </span>
  );
}

/** One label per status, stacked over the widest, plus the live region. */
function StatusLabels({ status }: Readonly<{ status: CopyStatus }>) {
  return (
    <span className="grid text-left">
      <span aria-hidden="true" className="invisible col-start-1 row-start-1">
        {LABELS.idle}
      </span>
      {STATUSES.map((s) => (
        <span
          aria-hidden="true"
          className={cn(
            SWAP_LAYER,
            "truncate",
            s === status ? SWAP_TEXT_SHOWN : SWAP_TEXT_HIDDEN,
          )}
          key={s}
        >
          {LABELS[s]}
        </span>
      ))}
      {/* Live region: the spoken confirmation that the copy landed. */}
      <output className="sr-only">{LABELS[status]}</output>
    </span>
  );
}

export function CopyMarkdownButton({
  className,
}: Readonly<{ className?: string }>): JSX.Element {
  const getMarkdown = useCallback(async () => {
    const response = await fetch(markdownPath(globalThis.location.pathname), {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });

    if (!response.ok) {
      throw new Error("Failed to fetch markdown");
    }

    return response.text();
  }, []);

  const { status, copy } = useCopyToClipboard(getMarkdown);

  return (
    <button
      aria-label={LABELS.idle}
      className={cn(
        "focus-ring -mr-2 inline-flex min-h-10 items-center gap-2 px-2 font-mono text-sm leading-5 font-light tracking-[0.24px] text-muted-foreground uppercase transition-colors duration-150 ease-out hover:text-foreground motion-reduce:transition-none",
        COPY_STATUS_CLASS[status],
        className,
      )}
      onClick={() => {
        void copy();
      }}
      type="button"
    >
      <StatusIcons status={status} />
      <StatusLabels status={status} />
    </button>
  );
}
