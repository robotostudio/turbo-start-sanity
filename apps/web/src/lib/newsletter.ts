import { env } from "@workspace/env/server";
import { Logger } from "@workspace/logger";

const REQUEST_TIMEOUT_MS = 5000;

const logger = new Logger("Newsletter");

export type SubscribeEmailResult =
  | { ok: true }
  | { ok: false; error: "unconfigured" | "provider-failed" };

// Read by the page builder: with no endpoint the block renders no form, so a
// starter without a newsletter provider never shows one that goes nowhere.
export function isNewsletterConfigured(): boolean {
  return Boolean(env.NEWSLETTER_SUBSCRIBE_URL);
}

async function discardBody(response: Response) {
  try {
    await response.body?.cancel();
  } catch (error) {
    logger.warn("Could not cancel the provider response body", error);
  }
}

// Provider agnostic: POSTs `{ email }` as JSON to the configured endpoint and
// treats any 2xx as signed up. Swap the body or headers here for a provider
// that wants another shape.
export async function subscribeEmail(
  email: string,
): Promise<SubscribeEmailResult> {
  const endpoint = env.NEWSLETTER_SUBSCRIBE_URL;

  if (!endpoint) {
    return { ok: false, error: "unconfigured" };
  }

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    // The body is never read: cancel it so the socket is freed now. Not
    // awaited: a failed cancel must not turn a sign-up that worked into a
    // failure the visitor retries.
    void discardBody(response);

    if (!response.ok) {
      // The status only: the address is personal data and stays out of logs.
      logger.error("Provider rejected a sign-up", { status: response.status });

      return { ok: false, error: "provider-failed" };
    }

    return { ok: true };
  } catch (error) {
    logger.error("Provider request failed", {
      name: error instanceof Error ? error.name : "unknown",
    });

    return { ok: false, error: "provider-failed" };
  }
}
