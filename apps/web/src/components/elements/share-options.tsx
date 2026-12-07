"use client";

import {
  CopyIcon,
  InstagramIcon,
  LinkedInIcon,
  RedditIcon,
  XIcon,
} from "@workspace/sanity-blocks/internal/icons";
import { NEW_TAB_NOTE } from "@workspace/sanity-blocks/internal/new-tab-note";
import {
  COPY_STATUS_CLASS,
  SWAP_HIDDEN,
  SWAP_LAYER,
  SWAP_SHOWN,
  SWAP_TEXT_HIDDEN,
  SWAP_TEXT_SHOWN,
  useCopyToClipboard,
} from "@workspace/sanity-blocks/internal/use-copy";
import { cn } from "@workspace/tailwind-config/utils";
import { Check } from "lucide-react";
import type { FC, JSX } from "react";

interface ShareTarget {
  readonly network: string;
  readonly label: string;
  readonly icon: FC<{ className?: string }>;
  readonly url: (encodedUrl: string, encodedTitle: string) => string;
  // Networks with no web share-URL endpoint (Instagram) use the native Web
  // Share sheet instead of a plain link.
  readonly webShare?: boolean;
}

// Each control's accessible name starts with its visible `label`, so a
// voice-control user can say what they see ("Post", "Share").
const SHARE_TARGETS: readonly ShareTarget[] = [
  {
    network: "X",
    label: "Post",
    icon: XIcon,
    url: (u, t) => `https://twitter.com/intent/tweet?url=${u}&text=${t}`,
  },
  {
    network: "Instagram",
    label: "Post",
    icon: InstagramIcon,
    url: () => "https://www.instagram.com/",
    webShare: true,
  },
  {
    network: "LinkedIn",
    label: "Share",
    icon: LinkedInIcon,
    url: (u) => `https://www.linkedin.com/sharing/share-offsite/?url=${u}`,
  },
  {
    network: "Reddit",
    label: "Post",
    icon: RedditIcon,
    url: (u, t) => `https://www.reddit.com/submit?url=${u}&title=${t}`,
  },
] as const;

const SHARE_CLASS =
  "focus-ring-inset flex flex-col items-center justify-center gap-1 rounded-none px-3 py-1.5 text-muted-foreground transition-colors hover:text-foreground";

/** One network: a share link, or a Web Share button where it has no link. */
function ShareTargetLink({
  target,
  href,
  onWebShare,
}: Readonly<{
  target: ShareTarget;
  href: string;
  onWebShare: (fallbackUrl: string) => void;
}>) {
  if (target.webShare === true) {
    return (
      <button
        aria-label={`${target.label} on ${target.network}`}
        className={SHARE_CLASS}
        onClick={() => {
          onWebShare(href);
        }}
        type="button"
      >
        <target.icon className="size-4.5" />
        <span className="text-xs tracking-[0.02em]">{target.label}</span>
      </button>
    );
  }

  return (
    <a
      aria-label={`${target.label} on ${target.network}${NEW_TAB_NOTE}`}
      className={SHARE_CLASS}
      href={href}
      rel="noopener noreferrer"
      target="_blank"
    >
      <target.icon className="size-4.5" />
      <span className="text-xs tracking-[0.02em]">{target.label}</span>
    </a>
  );
}

/** The check and copy icons, and the "Copied" and "Copy" labels, stacked. */
function CopySwap({ copied }: Readonly<{ copied: boolean }>) {
  return (
    <>
      <span aria-hidden="true" className="grid size-4.5 place-items-center">
        <Check
          className={cn(
            SWAP_LAYER,
            "size-4.5",
            copied ? SWAP_SHOWN : SWAP_HIDDEN,
          )}
        />
        <CopyIcon
          className={cn(
            SWAP_LAYER,
            "size-4.5",
            copied ? SWAP_HIDDEN : SWAP_SHOWN,
          )}
        />
      </span>
      <span aria-hidden="true" className="grid text-xs tracking-[0.02em]">
        <span
          className={cn(
            SWAP_LAYER,
            copied ? SWAP_TEXT_SHOWN : SWAP_TEXT_HIDDEN,
          )}
        >
          Copied
        </span>
        <span
          className={cn(
            SWAP_LAYER,
            copied ? SWAP_TEXT_HIDDEN : SWAP_TEXT_SHOWN,
          )}
        >
          Copy
        </span>
      </span>
    </>
  );
}

/** Copies the share URL, swapping its icon and label while it shows "Copied". */
function CopyLinkButton({
  getShareUrl,
}: Readonly<{ getShareUrl: () => string }>) {
  const { status: copyStatus, copy } = useCopyToClipboard(getShareUrl);
  const copied = copyStatus === "copied";

  return (
    <button
      aria-label="Copy link to clipboard"
      className={cn(
        "focus-ring-inset flex flex-col items-center justify-center gap-1 rounded-none px-3 py-1.5 text-muted-foreground transition-colors hover:text-foreground",
        COPY_STATUS_CLASS[copyStatus],
      )}
      onClick={() => {
        void copy();
      }}
      type="button"
    >
      <CopySwap copied={copied} />
      <output className="sr-only">
        {copyStatus === "copied" ? "Link copied to clipboard" : ""}
        {copyStatus === "error" ? "Could not copy link" : ""}
      </output>
    </button>
  );
}

export function ShareOptions({
  title,
  shareUrl,
}: Readonly<{ title?: string; shareUrl?: string }>): JSX.Element {
  const getShareUrl = () => shareUrl || globalThis.location.href;

  const encodedUrl = encodeURIComponent(shareUrl || "");
  const encodedTitle = encodeURIComponent(title || "");

  const handleWebShare = async (fallbackUrl: string) => {
    const resolvedUrl = getShareUrl();

    if ("share" in navigator) {
      try {
        await navigator.share({ title: title || undefined, url: resolvedUrl });

        return;
      } catch {
        // Cancelled or the share failed — fall through to the fallback link.
      }
    }

    globalThis.open(fallbackUrl, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="flex items-center justify-between border-t border-zinc-900 px-1 pt-4 dark:border-zinc-50">
      {SHARE_TARGETS.map((target) => (
        <ShareTargetLink
          href={target.url(encodedUrl, encodedTitle)}
          key={target.network}
          onWebShare={(fallbackUrl) => {
            void handleWebShare(fallbackUrl);
          }}
          target={target}
        />
      ))}
      <CopyLinkButton getShareUrl={getShareUrl} />
    </div>
  );
}
