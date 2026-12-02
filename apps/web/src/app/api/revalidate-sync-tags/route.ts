import { timingSafeEqual } from "node:crypto";

import { env } from "@workspace/env/server";
import { Logger } from "@workspace/logger";
import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const logger = new Logger("RevalidateSyncTags");

// Cap the tag count so a caller can't force an unbounded revalidate loop.
const MAX_TAGS = 1000;

// Constant-time secret comparison; length-guarded so buffers match.
function secretsMatch(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);

  return a.length === b.length && timingSafeEqual(a, b);
}

/** The body the `invalidate-tags` Sanity Function posts. */
interface SyncTagsBody {
  syncTags: string[];
}

/** The parser for the webhook body: a non-empty, bounded array of strings. */
function isSyncTagsBody(body: unknown): body is SyncTagsBody {
  if (!(body instanceof Object && "syncTags" in body)) {
    return false;
  }

  const { syncTags } = body;

  return (
    Array.isArray(syncTags) &&
    syncTags.length > 0 &&
    syncTags.length <= MAX_TAGS &&
    // oxlint-disable-next-line roboto/no-runtime-typeof -- this guard is the parser at the webhook body boundary
    syncTags.every((tag) => typeof tag === "string")
  );
}

/** The body's tags, or the 400 for a body that is not JSON or not tags. */
async function readSyncTags(req: NextRequest): Promise<string[] | Response> {
  try {
    const body: unknown = await req.json();

    return isSyncTagsBody(body)
      ? body.syncTags
      : new Response(
          "Bad Request: syncTags must be a non-empty array of strings",
          { status: 400 },
        );
  } catch {
    return new Response("Bad Request: body must be valid JSON", {
      status: 400,
    });
  }
}

export async function POST(req: NextRequest): Promise<Response> {
  const expected = env.SANITY_REVALIDATE_SECRET;
  const secret = req.headers.get("authorization")?.replace("Bearer ", "");

  // Fail closed: reject when the shared secret is unset or doesn't match.
  if (!(expected && secret) || !secretsMatch(secret, expected)) {
    logger.warn("Rejected unauthorized revalidate request", {
      hasAuthHeader: Boolean(secret),
      secretConfigured: Boolean(expected),
    });

    return new Response("Unauthorized", { status: 401 });
  }

  const syncTags = await readSyncTags(req);

  if (syncTags instanceof Response) {
    return syncTags;
  }

  for (const tag of syncTags) {
    // `sanityFetch` tags entries as `sanity:${tag}`; `{ expire: 0 }` = no stale window.
    revalidateTag(`sanity:${tag}`, { expire: 0 });
  }

  return NextResponse.json({ revalidated: true, syncTags });
}
