import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** The env keys the route reads; each test sets or clears them. */
interface ContextEnv {
  SANITY_CONTEXT_ENDPOINT?: string;
  SANITY_CONTEXT_TOKEN?: string;
}

const env: ContextEnv = {};

/** The parts of a `streamText` result the route reads. */
interface StreamResult {
  textStream: AsyncIterable<string>;
  finishReason: Promise<string>;
}

const streamText = vi.fn<(options: { prompt: string }) => StreamResult>();

// oxlint-disable-next-line roboto/no-module-mocking, vitest/prefer-import-in-mock -- the route reads @workspace/env/server directly; a two-key env fails the typed form
vi.mock("@workspace/env/server", () => ({ env }));

// The model and the knowledge base are network boundaries.
// oxlint-disable-next-line roboto/no-module-mocking, vitest/prefer-import-in-mock -- the route imports createMCPClient directly; a tools/close stub fails the typed MCPClient
vi.mock("@ai-sdk/mcp", () => ({
  createMCPClient: vi
    .fn<
      () => Promise<{
        tools: () => Promise<object>;
        close: () => Promise<void>;
      }>
    >()
    .mockResolvedValue({
      tools: vi.fn<() => Promise<object>>().mockResolvedValue({}),
      close: vi.fn<() => Promise<void>>().mockResolvedValue(),
    }),
}));

// oxlint-disable-next-line roboto/no-module-mocking, vitest/prefer-import-in-mock -- the route imports streamText directly; a stub of the generic streamText fails the typed form
vi.mock("ai", () => ({ isStepCount: () => () => false, streamText }));

const { POST } = await import("./route");

// The rate limiter is per IP and lives for the module, so each test asks
// from its own address.
const ipCounter = { last: 0 };

function freshIp() {
  ipCounter.last += 1;

  return `203.0.113.${ipCounter.last}`;
}

/** A raw request body, or a JSON one the test serializes. */
type AskBody = string | { question?: string | number };

async function ask(body: AskBody, forwardedFor: string) {
  return POST(
    new NextRequest("http://localhost:3000/api/ask", {
      method: "POST",
      headers: { "x-forwarded-for": forwardedFor },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

function answerWith(text: string) {
  streamText.mockReturnValue({
    // oxlint-disable-next-line typescript/require-await -- an async generator is how the stub yields an AsyncIterable, as the AI SDK's textStream is
    textStream: (async function* () {
      yield text;
    })(),
    finishReason: Promise.resolve("stop"),
  });
}

describe("the /api/ask POST handler", () => {
  beforeEach(() => {
    env.SANITY_CONTEXT_ENDPOINT = "https://context.example.com/mcp";
    env.SANITY_CONTEXT_TOKEN = "token";
    streamText.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns 503 until the context endpoint and token are both set", async () => {
    env.SANITY_CONTEXT_TOKEN = undefined;
    const res = await ask({ question: "Hi?" }, freshIp());

    expect(res.status).toBe(503);
  });

  it("streams the answer to a trimmed question", async () => {
    answerWith("It uses Sanity.");
    const res = await ask({ question: "  What CMS?  " }, freshIp());

    expect(res.status).toBe(200);
    await expect(res.text()).resolves.toBe("It uses Sanity.");
    expect(streamText.mock.calls[0]?.[0].prompt).toBe("What CMS?");
  });

  it("accepts a question of exactly 500 characters", async () => {
    answerWith("ok");
    const res = await ask({ question: "a".repeat(500) }, freshIp());

    expect(res.status).toBe(200);
  });

  it.each([
    ["invalid JSON", "{not json"],
    ["no question", {}],
    ["a non-string question", { question: 42 }],
    ["a blank question", { question: "   " }],
    ["a question over 500 characters", { question: "a".repeat(501) }],
  ])("rejects %s with 400 without calling the model", async (_case, body) => {
    const res = await ask(body, freshIp());

    expect(res.status).toBe(400);
    expect(streamText).not.toHaveBeenCalled();
  });

  it("allows 5 requests a minute per IP, then answers 429", async () => {
    const ip = freshIp();
    const statuses: number[] = [];

    for (let i = 0; i < 6; i++) {
      // oxlint-disable-next-line eslint/no-await-in-loop -- the limiter counts requests in arrival order, so each must land before the next
      const res = await ask({}, ip);
      statuses.push(res.status);
    }

    expect(statuses).toStrictEqual([400, 400, 400, 400, 400, 429]);

    // Another visitor is unaffected.
    const other = await ask({}, freshIp());

    expect(other.status).toBe(400);
  });

  it("limits by the last x-forwarded-for entry, which the client cannot spoof", async () => {
    const ip = freshIp();

    for (let i = 0; i < 5; i++) {
      // oxlint-disable-next-line eslint/no-await-in-loop -- the limiter counts requests in arrival order, so each must land before the next
      await ask({}, `198.51.100.${i}, ${ip}`);
    }

    const res = await ask({}, `198.51.100.99, ${ip}`);

    expect(res.status).toBe(429);
  });

  it("lets an IP ask again once its minute has passed", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const ip = freshIp();

    for (let i = 0; i < 5; i++) {
      // oxlint-disable-next-line eslint/no-await-in-loop -- the limiter counts requests in arrival order, so each must land before the next
      await ask({}, ip);
    }

    vi.advanceTimersByTime(59_999);

    const limited = await ask({}, ip);

    expect(limited.status).toBe(429);

    vi.advanceTimersByTime(1);

    const allowed = await ask({}, ip);

    expect(allowed.status).toBe(400);
  });
});
