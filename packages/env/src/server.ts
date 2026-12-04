import { createEnv } from "@t3-oss/env-nextjs";
import { vercel } from "@t3-oss/env-nextjs/presets-zod";
import { z } from "zod/v4";

const env = createEnv({
  shared: {
    NODE_ENV: z
      .enum(["development", "production", "test"])
      .default("development"),
  },

  server: {
    SANITY_API_READ_TOKEN: z.string().min(1),
    // No runtime code reads it: only the Presentation e2e suite and the
    // generate-thumbnails-agentic skill do, via process.env. Optional so the
    // site boots with a read token alone.
    SANITY_API_WRITE_TOKEN: z.string().min(1).optional(),
    // Shared secret for the `/api/revalidate-sync-tags` webhook. Optional so
    // existing deployments still boot; the webhook fails closed when unset.
    SANITY_REVALIDATE_SECRET: z.string().min(1).optional(),
    // FAQ ask box; `/api/ask` returns 503 until both are set.
    SANITY_CONTEXT_ENDPOINT: z.url().optional(),
    SANITY_CONTEXT_TOKEN: z.string().min(1).optional(),
    // Newsletter block: the provider endpoint that receives a sign-up as a
    // JSON `{ "email" }` POST. The block hides its form while it is unset.
    NEWSLETTER_SUBSCRIBE_URL: z.url().optional(),
  },

  experimental__runtimeEnv: {
    NODE_ENV: process.env.NODE_ENV,
  },

  // Treat empty env strings (e.g. `SANITY_REVALIDATE_SECRET=` in .env.example)
  // as unset, so `.optional()` vars don't fail `.min(1)` on a blank value.
  emptyStringAsUndefined: true,

  extends: [vercel()],
});

export { env };
