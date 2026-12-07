import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const env: { SANITY_CONTEXT_ENDPOINT?: string; SANITY_CONTEXT_TOKEN?: string } =
  {};
const streamText = vi.fn();
const listTools = vi.fn(async () => ({}));
const closeClient = vi.fn(async () => {});
const createMCPClient = vi.fn(async (_config: unknown) => ({
  tools: listTools,
  close: closeClient,
}));

vi.mock("@workspace/env/server", () => ({ env }));
// The model and the knowledge base are network boundaries.
vi.mock("@ai-sdk/mcp", () => ({ createMCPClient }));
vi.mock("ai", () => ({ isStepCount: () => () => false, streamText }));

// The knowledge base client lives for the module, so a test that counts
// connects gets a fresh copy of the route.
async function freshRoute() {
  vi.resetModules();
  createMCPClient.mockClear();
  listTools.mockClear();
  closeClient.mockClear();
  return (await import("./route")).POST;
}

let POST = await freshRoute();

// The rate limiter is per IP and lives for the module, so each test asks
// from its own address.
let nextIp = 0;
function freshIp() {
  nextIp += 1;
  return `203.0.113.${nextIp}`;
}

function ask(body: unknown, forwardedFor: string) {
  return POST(
    new NextRequest("http://localhost:3000/api/ask", {
      method: "POST",
      headers: { "x-forwarded-for": forwardedFor },
      body: typeof body === "string" ? body : JSON.stringify(body),
    })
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

describe("POST /api/ask", () => {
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
    expect(await res.text()).toBe("It uses Sanity.");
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

  it("opens the knowledge base once and reuses it for the next question", async () => {
    POST = await freshRoute();
    answerWith("first");
    await (await ask({ question: "One?" }, freshIp())).text();
    answerWith("second");
    await (await ask({ question: "Two?" }, freshIp())).text();

    expect(createMCPClient).toHaveBeenCalledTimes(1);
    expect(listTools).toHaveBeenCalledTimes(1);
    expect(closeClient).not.toHaveBeenCalled();
  });

  it("opens a fresh client after the knowledge base fails to open", async () => {
    POST = await freshRoute();
    listTools.mockRejectedValueOnce(new Error("unreachable"));
    const failed = await ask({ question: "One?" }, freshIp());
    expect(await failed.text()).toBe(
      "Sorry, something went wrong. Please try again."
    );
    expect(closeClient).toHaveBeenCalledTimes(1);

    answerWith("Back up.");
    const res = await ask({ question: "Two?" }, freshIp());
    expect(await res.text()).toBe("Back up.");
    expect(createMCPClient).toHaveBeenCalledTimes(2);
  });

  interface ClientConfig {
    transport: { onSessionExpired: (id: string) => void };
    onUncaughtError: (error: unknown) => void;
  }
  const clientConfig = (call: number) =>
    createMCPClient.mock.calls[call]?.[0] as ClientConfig;

  it("drops the client when its session expires, and closes it later", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout"] });
    POST = await freshRoute();
    answerWith("first");
    await (await ask({ question: "One?" }, freshIp())).text();
    clientConfig(0).transport.onSessionExpired("session");

    answerWith("second");
    await (await ask({ question: "Two?" }, freshIp())).text();
    expect(createMCPClient).toHaveBeenCalledTimes(2);

    // Questions still answering and the library's tool-call retry hold it.
    expect(closeClient).not.toHaveBeenCalled();
    vi.advanceTimersByTime(300_000);
    await vi.waitFor(() => expect(closeClient).toHaveBeenCalledTimes(1));
  });

  it("drops the client on a transport error, but a late error from an old client keeps the new one", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout"] });
    POST = await freshRoute();
    answerWith("first");
    await (await ask({ question: "One?" }, freshIp())).text();
    clientConfig(0).onUncaughtError(new Error("HTTP 503"));

    answerWith("second");
    await (await ask({ question: "Two?" }, freshIp())).text();
    expect(createMCPClient).toHaveBeenCalledTimes(2);

    // The first client fails again after the second one opened.
    clientConfig(0).onUncaughtError(new Error("HTTP 503"));
    answerWith("third");
    await (await ask({ question: "Three?" }, freshIp())).text();
    expect(createMCPClient).toHaveBeenCalledTimes(2);

    vi.advanceTimersByTime(300_000);
    await vi.waitFor(() => expect(closeClient).toHaveBeenCalledTimes(1));
  });
});
