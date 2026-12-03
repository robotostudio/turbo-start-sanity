import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const env: { NEWSLETTER_SUBSCRIBE_URL?: string } = {};
vi.mock("@workspace/env/server", () => ({ env }));

// The rate limiter is per IP and lives for the module, so each test signs up
// from its own address.
let forwardedFor = "";
let nextIp = 0;
function freshIp() {
  nextIp += 1;
  return `203.0.113.${nextIp}`;
}
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-forwarded-for": forwardedFor }),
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
  const fetchMock = vi.fn();

  beforeEach(() => {
    env.NEWSLETTER_SUBSCRIBE_URL = ENDPOINT;
    forwardedFor = freshIp();
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "log").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("posts the email to the endpoint and returns success", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 201 }));

    const state = await subscribeNewsletter(
      IDLE,
      form({ email: " ada@example.com " })
    );

    expect(state).toEqual({ status: "success" });
    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe(ENDPOINT);
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual({ email: "ada@example.com" });
  });

  it("still succeeds when cancelling the unread body fails after a 2xx", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 201,
      body: { cancel: () => Promise.reject(new Error("cancel failed")) },
    });

    const state = await subscribeNewsletter(
      IDLE,
      form({ email: "ada@example.com" })
    );

    expect(state).toEqual({ status: "success" });
  });

  it("allows 5 sign-ups a minute per IP, then answers rate-limited without calling the provider", async () => {
    fetchMock.mockImplementation(
      async () => new Response(null, { status: 201 })
    );
    const states = [];
    for (let i = 0; i < 6; i++) {
      states.push(
        await subscribeNewsletter(IDLE, form({ email: "ada@example.com" }))
      );
    }

    expect(states.slice(0, 5)).toEqual(
      Array.from({ length: 5 }, () => ({ status: "success" }))
    );
    expect(states[5]).toEqual({
      status: "error",
      error: "rate-limited",
      email: "ada@example.com",
    });
    expect(fetchMock).toHaveBeenCalledTimes(5);

    // Another visitor is unaffected.
    forwardedFor = freshIp();
    expect(
      await subscribeNewsletter(IDLE, form({ email: "bob@example.com" }))
    ).toEqual({ status: "success" });
  });

  it("limits by the last x-forwarded-for entry, which the caller cannot spoof", async () => {
    const ip = freshIp();
    for (let i = 0; i < 5; i++) {
      forwardedFor = `198.51.100.${i}, ${ip}`;
      await subscribeNewsletter(IDLE, form({ email: "not-mail" }));
    }
    forwardedFor = `198.51.100.99, ${ip}`;

    const state = await subscribeNewsletter(
      IDLE,
      form({ email: "ada@example.com" })
    );

    expect(state).toMatchObject({ status: "error", error: "rate-limited" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects an invalid email without calling the provider", async () => {
    const state = await subscribeNewsletter(IDLE, form({ email: "not-mail" }));

    expect(state).toEqual({
      status: "error",
      error: "invalid-email",
      email: "not-mail",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects an address longer than 254 characters", async () => {
    const email = `${"a".repeat(250)}@example.com`;

    const state = await subscribeNewsletter(IDLE, form({ email }));

    expect(state).toEqual({ status: "error", error: "invalid-email", email });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("fails without calling anything when no endpoint is configured", async () => {
    env.NEWSLETTER_SUBSCRIBE_URL = undefined;

    const state = await subscribeNewsletter(
      IDLE,
      form({ email: "ada@example.com" })
    );

    expect(state).toEqual({
      status: "error",
      error: "failed",
      email: "ada@example.com",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns a generic failure when the provider answers non-2xx", async () => {
    fetchMock.mockResolvedValue(
      new Response("upstream detail", { status: 500 })
    );

    const state = await subscribeNewsletter(
      IDLE,
      form({ email: "ada@example.com" })
    );

    expect(state).toEqual({
      status: "error",
      error: "failed",
      email: "ada@example.com",
    });
  });

  it("returns a generic failure when the provider request throws", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));

    const state = await subscribeNewsletter(
      IDLE,
      form({ email: "ada@example.com" })
    );

    expect(state).toEqual({
      status: "error",
      error: "failed",
      email: "ada@example.com",
    });
  });

  it("keeps the address out of the logs", async () => {
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
    fetchMock.mockResolvedValue(new Response(null, { status: 500 }));

    await subscribeNewsletter(IDLE, form({ email: "ada@example.com" }));

    expect(JSON.stringify(errorLog.mock.calls)).not.toContain("ada@");
  });

  it("acts as if it worked, and sends nothing on, when the honeypot is filled", async () => {
    const state = await subscribeNewsletter(
      IDLE,
      form({ email: "bot@example.com", nl_hp_field: "https://spam.example" })
    );

    expect(state).toEqual({ status: "success" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
