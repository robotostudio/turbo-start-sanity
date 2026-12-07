import { Button } from "@workspace/ui/components/button";
import type { Metadata } from "next";
import Link from "next/link";
import type { JSX } from "react";

import { MAIN_CONTENT_ID } from "@/components/skip-link";
import { getNotFoundMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  return getNotFoundMetadata();
}

export default function NotFound(): JSX.Element {
  return (
    <main
      className="flex min-h-[calc(100svh-4rem)] scroll-mt-16 flex-col items-center justify-center px-6 py-24"
      id={MAIN_CONTENT_ID}
    >
      <div className="grid w-full max-w-2xl justify-items-center gap-8 text-center">
        <div className="inline-flex items-center gap-2.5 border border-border px-3 py-1.5 font-mono text-sm font-light tracking-[0.28px] text-foreground uppercase">
          <span className="size-2 shrink-0 rounded-[1px] bg-accent-green" />
          <span>Not found</span>
        </div>

        <h1 className="text-[clamp(6rem,26vw,15rem)] leading-[0.8] font-normal tracking-tighter text-foreground">
          4
          <span className="bg-grid-dots bg-clip-text text-foreground [-webkit-text-fill-color:transparent]">
            0
          </span>
          4
        </h1>

        <h2 className="max-w-2xl text-3xl font-normal tracking-tight text-balance sm:text-4xl">
          The page you are looking for does not exist.
        </h2>

        <Button
          asChild
          className="h-9 rounded-full px-4 font-mono text-sm font-normal tracking-wide uppercase"
          size="sm"
          variant="secondary"
        >
          <Link href="/">Return home</Link>
        </Button>
      </div>
    </main>
  );
}
