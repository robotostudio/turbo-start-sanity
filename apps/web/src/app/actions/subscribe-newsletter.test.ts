import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** The env key the action reads; each test sets or clears it. */
interface NewsletterEnv {
  NEWSLETTER_SUBSCRIBE_URL?: string;
}

const env: NewsletterEnv = {};

// oxlint-disable-next-line roboto/no-module-mocking, vitest/prefer-import-in-mock -- newsletter.ts reads @workspace/env/server directly; a one-key env fails the typed form
vi.mock("@workspace/env/server", () => ({ env }));

// The rate limiter is per IP and lives for the module, so each test signs up
// from its own address.
const requestHeaders = new Headers();

const ipCounter = { last: 0 };

function freshIp() {
  ipCounter.last += 1;

  return `203.0.113.${ipCounter.last}`;
}

// oxlint-disable-next-line roboto/no-module-mocking -- the action imports next/headers directly; no seam to inject
vi.mock(import("next/headers"), () => ({
  headers: vi.fn<() => Promise<Headers>>().mockResolvedValue(requestHeaders),
}));

const { subscribeNewsletter } = await import("./subscribe-newsletter");

const IDLE = { status: "idle" } as const;

const ENDPOINT = "https://newsletter.example.com/subscribe";

function form(fields: Record<string, string>) {
  const data = new FormData();

  for (const [name, value] of Object.entries(fields)) {
    data.set(name, value);
  }

  return data;
}

describe("subscribeNewsletter", () => {
  const fetchMock = vi.fn<typeof fetch>();

  // Stand in for the logger's console calls: silence them and record them.
  const errorLog = vi.fn<typeof console.error>();

  beforeEach(() => {
    env.NEWSLETTER_SUBSCRIBE_URL = ENDPOINT;
    requestHeaders.set("x-forwarded-for", freshIp());
    fetchMock.mockReset();
    errorLog.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "error").mockImplementation(errorLog);
    vi.spyOn(console, "log").mockImplementation(vi.fn<typeof console.log>());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("posts the email to the endpoint and returns success", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 201 }));

    const state = await subscribeNewsletter(
      IDLE,
      form({ email: " ada@example.com " }),
    );

    expect(state).toStrictEqual({ status: "success" });
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      ENDPOINT,
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ email: "ada@example.com" }),
      }),
    );
  });

  it("still succeeds when cancelling the unread body fails after a 2xx", async () => {
    const body = new ReadableStream({
      cancel() {
        throw new Error("cancel failed");
      },
    });

    fetchMock.mockResolvedValue(new Response(body, { status: 201 }));

    const state = await subscribeNewsletter(
      IDLE,
      form({ email: "ada@example.com" }),
    );

    expect(state).toStrictEqual({ status: "success" });
  });

  it("allows 5 sign-ups a minute per IP, then answers rate-limited without calling the provider", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 201 }));
    const states = [];

    for (let i = 0; i < 6; i++) {
      states.push(
        // oxlint-disable-next-line eslint/no-await-in-loop -- the limiter counts requests in arrival order, so each must land before the next
        await subscribeNewsletter(IDLE, form({ email: "ada@example.com" })),
      );
    }

    expect(states.slice(0, 5)).toStrictEqual(
      Array.from({ length: 5 }, () => ({ status: "success" })),
    );
    expect(states[5]).toStrictEqual({
      status: "error",
      error: "rate-limited",
      email: "ada@example.com",
    });
    expect(fetchMock).toHaveBeenCalledTimes(5);

    // Another visitor is unaffected.
    requestHeaders.set("x-forwarded-for", freshIp());

    await expect(
      subscribeNewsletter(IDLE, form({ email: "bob@example.com" })),
    ).resolves.toStrictEqual({ status: "success" });
  });

  it("limits by the last x-forwarded-for entry, which the caller cannot spoof", async () => {
    const ip = freshIp();

    for (let i = 0; i < 5; i++) {
      requestHeaders.set("x-forwarded-for", `198.51.100.${i}, ${ip}`);
      // oxlint-disable-next-line eslint/no-await-in-loop -- the limiter counts requests in arrival order, so each must land before the next
      await subscribeNewsletter(IDLE, form({ email: "not-mail" }));
    }

    requestHeaders.set("x-forwarded-for", `198.51.100.99, ${ip}`);

    const state = await subscribeNewsletter(
      IDLE,
      form({ email: "ada@example.com" }),
    );

    expect(state).toMatchObject({ status: "error", error: "rate-limited" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects an invalid email without calling the provider", async () => {
    const state = await subscribeNewsletter(IDLE, form({ email: "not-mail" }));

    expect(state).toStrictEqual({
      status: "error",
      error: "invalid-email",
      email: "not-mail",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects an address longer than 254 characters", async () => {
    const email = `${"a".repeat(250)}@example.com`;

    const state = await subscribeNewsletter(IDLE, form({ email }));

    expect(state).toStrictEqual({
      status: "error",
      error: "invalid-email",
      email,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("fails without calling anything when no endpoint is configured", async () => {
    env.NEWSLETTER_SUBSCRIBE_URL = undefined;

    const state = await subscribeNewsletter(
      IDLE,
      form({ email: "ada@example.com" }),
    );

    expect(state).toStrictEqual({
      status: "error",
      error: "failed",
      email: "ada@example.com",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns a generic failure when the provider answers non-2xx", async () => {
    fetchMock.mockResolvedValue(
      new Response("upstream detail", { status: 500 }),
    );

    const state = await subscribeNewsletter(
      IDLE,
      form({ email: "ada@example.com" }),
    );

    expect(state).toStrictEqual({
      status: "error",
      error: "failed",
      email: "ada@example.com",
    });
  });

  it("returns a generic failure when the provider request throws", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));

    const state = await subscribeNewsletter(
      IDLE,
      form({ email: "ada@example.com" }),
    );

    expect(state).toStrictEqual({
      status: "error",
      error: "failed",
      email: "ada@example.com",
    });
  });

  it("keeps the address out of the logs", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 500 }));

    await subscribeNewsletter(IDLE, form({ email: "ada@example.com" }));

    expect(JSON.stringify(errorLog.mock.calls)).not.toContain("ada@");
  });

  it("acts as if it worked, and sends nothing on, when the honeypot is filled", async () => {
    const state = await subscribeNewsletter(
      IDLE,
      form({ email: "bot@example.com", nl_hp_field: "https://spam.example" }),
    );

    expect(state).toStrictEqual({ status: "success" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
