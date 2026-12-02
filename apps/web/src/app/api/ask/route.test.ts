import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const env: { SANITY_CONTEXT_ENDPOINT?: string; SANITY_CONTEXT_TOKEN?: string } =
  {};

const streamText = vi.fn();

vi.mock("@workspace/env/server", () => ({ env }));

// The model and the knowledge base are network boundaries.
vi.mock("@ai-sdk/mcp", () => ({
  createMCPClient: async () => ({
    tools: async () => ({}),
    close: async () => {},
  }),
}));

vi.mock("ai", () => ({ isStepCount: () => () => false, streamText }));

const { POST } = await import("./route");

// The rate limiter is per IP and lives for the module, so each test asks
// from its own address.
let nextIp = 0;

function freshIp() {
  nextIp += 1;

  return `203.0.113.${nextIp}`;
}

async function ask(body: unknown, forwardedFor: string) {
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
    textStream: (async function* () {
      yield text;
    })(),
    finishReason: Promise.resolve("stop"),
  });
}

describe("pOST /api/ask", () => {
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
      statuses.push((await ask({}, ip)).status);
    }

    expect(statuses).toEqual([400, 400, 400, 400, 400, 429]);
    // Another visitor is unaffected.
    expect((await ask({}, freshIp())).status).toBe(400);
  });

  it("limits by the last x-forwarded-for entry, which the client cannot spoof", async () => {
    const ip = freshIp();

    for (let i = 0; i < 5; i++) {
      await ask({}, `198.51.100.${i}, ${ip}`);
    }

    expect((await ask({}, `198.51.100.99, ${ip}`)).status).toBe(429);
  });

  it("lets an IP ask again once its minute has passed", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const ip = freshIp();

    for (let i = 0; i < 5; i++) {
      await ask({}, ip);
    }

    vi.advanceTimersByTime(59_999);

    expect((await ask({}, ip)).status).toBe(429);

    vi.advanceTimersByTime(1);

    expect((await ask({}, ip)).status).toBe(400);
  });
});
