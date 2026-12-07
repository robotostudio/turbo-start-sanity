"use server";

import { Logger } from "@workspace/logger";
import { HONEYPOT_FIELD } from "@workspace/sanity-blocks/subscribe-newsletter/subscribe-state";
import type { SubscribeState } from "@workspace/sanity-blocks/subscribe-newsletter/subscribe-state";
import { headers } from "next/headers";

import { subscribeEmail } from "@/lib/newsletter";
import { clientIp, createRateLimiter } from "@/lib/rate-limit";

const MAX_EMAIL_LENGTH = 254;

// A loose shape check (something@domain.tld); the provider does the real one.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/u;

const logger = new Logger("SubscribeNewsletter");

// The action is public: anyone can call it by its ID, past the form and its
// honeypot, so every call counts against the caller's IP.
const isRateLimited = createRateLimiter();

function readField(formData: FormData, name: string): string {
  const value = formData.get(name);

  // A file upload in a text field reads as empty, like a missing field.
  return value instanceof File ? "" : value?.trim() || "";
}

export async function subscribeNewsletter(
  _previous: SubscribeState,
  formData: FormData,
): Promise<SubscribeState> {
  const email = readField(formData, "email");

  if (isRateLimited(clientIp(await headers()))) {
    return { status: "error", error: "rate-limited", email };
  }

  if (email.length > MAX_EMAIL_LENGTH || !EMAIL.test(email)) {
    return { status: "error", error: "invalid-email", email };
  }

  if (readField(formData, HONEYPOT_FIELD)) {
    logger.info("Dropped a sign-up that filled the honeypot field");

    return { status: "success" };
  }

  const result = await subscribeEmail(email);

  if (!result.ok) {
    return { status: "error", error: "failed", email };
  }

  return { status: "success" };
}
