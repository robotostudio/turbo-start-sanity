import { createMCPClient } from "@ai-sdk/mcp";
import type { MCPClient } from "@ai-sdk/mcp";
import { env } from "@workspace/env/server";
import { Logger } from "@workspace/logger";
import { isStepCount, streamText } from "ai";
import type { ToolSet } from "ai";
import type { NextRequest } from "next/server";

import { clientIp, createRateLimiter } from "@/lib/rate-limit";

const logger = new Logger("AskRoute");

const MAX_QUESTION_LENGTH = 500;

const MAX_STEPS = 10;

const ERROR_MESSAGE = "Sorry, something went wrong. Please try again.";

const CUT_OFF_NOTE = "\n\n(The answer was cut off. Please try again.)";

const UNAVAILABLE_MESSAGE =
  "The assistant is temporarily unavailable. Please try again later.";

const isRateLimited = createRateLimiter();

const SYSTEM_PROMPT = `You answer visitor questions in the FAQ section of the Turbo Start Sanity website.
Use the knowledge base tools for every answer: call initial_context, then knowledge_base_read on the entries that fit the question.
Answer only from what those entries say. If they don't cover the question, say so plainly and suggest opening an issue on GitHub.
Reply with the answer only; don't announce or describe the tool calls.
Keep answers short: a few sentences, in plain text with no Markdown.`;

interface AskConfig {
  endpoint: string;
  token: string;
}

/** The JSON a client posts. */
interface AskBody {
  question: string;
}

/** The parser for the request body, which arrives untyped. */
function isAskBody(body: unknown): body is AskBody {
  return (
    body instanceof Object &&
    "question" in body &&
    // oxlint-disable-next-line roboto/no-runtime-typeof -- this guard is the parser at the request-body boundary
    typeof body.question === "string"
  );
}

async function readQuestion(req: NextRequest): Promise<string> {
  try {
    const body: unknown = await req.json();

    return isAskBody(body) ? body.question.trim() : "";
  } catch {
    return "";
  }
}

/** An AI Gateway error: it answers 402 once the key's spending limit is reached. */
interface BudgetExhaustedError {
  statusCode: 402;
}

function isBudgetExhausted(error: unknown): error is BudgetExhaustedError {
  return (
    error instanceof Object && "statusCode" in error && error.statusCode === 402
  );
}

interface KnowledgeBase {
  client: MCPClient;
  tools: ToolSet;
}

// One MCP client per server instance, opened on the first question and shared
// by the ones after it, so a question no longer pays for a connect and a tool
// listing. The client drops itself when it fails (open, transport or session
// error), and the next question opens a fresh one. Model errors leave it be.
let knowledgeBase: Promise<KnowledgeBase> | undefined = undefined;

// A dropped client stays open this long: questions still answering hold it,
// and so does the library's own retry of a 408, 409, 429 or 5xx tool call,
// which a close would turn into a "closed client" failure. Matches Vercel's
// default function duration, so no answer outlives it.
const DROPPED_CLIENT_CLOSE_DELAY_MS = 300_000;

function dropKnowledgeBase(stale: Promise<KnowledgeBase>) {
  if (knowledgeBase !== stale) {
    return;
  }

  knowledgeBase = undefined;
  setTimeout(() => {
    void closeKnowledgeBase(stale);
  }, DROPPED_CLIENT_CLOSE_DELAY_MS).unref();
}

async function closeKnowledgeBase(stale: Promise<KnowledgeBase>) {
  // oxlint-disable-next-line roboto/no-swallowed-catch -- a failed open has no client to close, and the caller that awaited it already logged the error.
  const opened = await stale.catch(() => undefined);

  try {
    await opened?.client.close();
  } catch (error) {
    logger.warn("Dropped knowledge base client did not close", error);
  }
}

async function openKnowledgeBase(
  config: AskConfig,
  onFailure: () => void,
): Promise<KnowledgeBase> {
  const client = await createMCPClient({
    transport: {
      type: "http",
      url: config.endpoint,
      headers: { Authorization: `Bearer ${config.token}` },
      onSessionExpired: onFailure,
    },
    onUncaughtError: (error) => {
      logger.error("Knowledge base client failed", error);
      onFailure();
    },
  });

  try {
    return { client, tools: await client.tools() };
  } catch (error) {
    try {
      await client.close();
    } catch (closeError) {
      logger.warn("Knowledge base client did not close", closeError);
    }

    throw error;
  }
}

// A failed open drops itself too, so the next question retries. The caller
// that awaits `opening` reports the error.
async function dropOnFailedOpen(opening: Promise<KnowledgeBase>) {
  try {
    await opening;
  } catch {
    dropKnowledgeBase(opening);
  }
}

async function getKnowledgeBase(config: AskConfig): Promise<KnowledgeBase> {
  if (!knowledgeBase) {
    const opening: Promise<KnowledgeBase> = openKnowledgeBase(config, () => {
      dropKnowledgeBase(opening);
    });

    knowledgeBase = opening;
    void dropOnFailedOpen(opening);
  }

  return knowledgeBase;
}

async function streamAnswer(
  config: AskConfig,
  question: string,
  signal: AbortSignal,
  onText: (text: string) => void,
): Promise<boolean> {
  const { tools } = await getKnowledgeBase(config);

  // The stream ends quietly on error; keep it to rethrow, so the caller sees
  // the cause.
  const streamErrors: unknown[] = [];

  const result = streamText({
    model: "anthropic/claude-opus-5",
    maxOutputTokens: 8000,
    reasoning: "low",
    instructions: SYSTEM_PROMPT,
    tools,
    stopWhen: isStepCount(MAX_STEPS),
    prompt: question,
    abortSignal: signal,
    onError: ({ error }) => {
      streamErrors.push(error);
    },
  });

  for await (const text of result.textStream) {
    onText(text);
  }

  try {
    const finishReason = await result.finishReason;

    if (streamErrors.length > 0) {
      throw streamErrors.at(-1);
    }

    if (finishReason === "content-filter") {
      onText("Sorry, I can't answer that.");

      return true;
    }

    return finishReason === "stop";
  } catch (error) {
    throw streamErrors.at(-1) ?? error;
  }
}

/** The answer as a text stream; it ends with a note when the answer stops early. */
function answerStream(
  config: AskConfig,
  question: string,
  signal: AbortSignal,
): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      let sentText = false;

      const send = (text: string) => {
        if (signal.aborted || !text) {
          return;
        }

        sentText = true;
        controller.enqueue(encoder.encode(text));
      };

      // A partial answer gets a cut-off note, never a glued-on error.
      const endEarly = (message: string) => {
        send(sentText ? CUT_OFF_NOTE : message);
      };

      try {
        const finished = await streamAnswer(config, question, signal, send);

        if (!finished) {
          endEarly(ERROR_MESSAGE);
        }
      } catch (error) {
        if (!signal.aborted) {
          logger.error("Ask request failed", error);
          endEarly(
            isBudgetExhausted(error) ? UNAVAILABLE_MESSAGE : ERROR_MESSAGE,
          );
        }
      } finally {
        if (!signal.aborted) {
          controller.close();
        }
      }
    },
  });
}

export async function POST(req: NextRequest): Promise<Response> {
  const endpoint = env.SANITY_CONTEXT_ENDPOINT;
  const token = env.SANITY_CONTEXT_TOKEN;

  if (!(endpoint && token)) {
    return new Response("Asking isn't set up on this site yet.", {
      status: 503,
    });
  }

  if (isRateLimited(clientIp(req.headers))) {
    return Response.json(
      {
        error:
          "Too many questions in a short time. Please wait a minute and try again.",
      },
      { status: 429 },
    );
  }

  const question = await readQuestion(req);

  if (!question || question.length > MAX_QUESTION_LENGTH) {
    return new Response(
      `Ask a question of up to ${MAX_QUESTION_LENGTH} characters.`,
      { status: 400 },
    );
  }

  const body = answerStream({ endpoint, token }, question, req.signal);

  return new Response(body, {
    headers: {
      "Cache-Control": "no-store",
      "Content-Type": "text/plain; charset=utf-8",
    },
  });
}
