import { setTimeout as sleep } from "node:timers/promises";

import { internalPathOnly } from "@workspace/sanity-blocks/internal/safe-href";
import { draftMode } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";

export async function GET(request: NextRequest): Promise<void> {
  // `redirect()` accepts absolute URLs, so an unchecked `?slug=` is an open one.
  const redirectUrl = internalPathOnly(
    request.nextUrl.searchParams.get("slug"),
    request.url,
  );

  const draft = await draftMode();
  draft.disable();
  await sleep(1000);
  redirect(redirectUrl);
}
