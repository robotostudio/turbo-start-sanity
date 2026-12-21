import { env } from "@workspace/env/server";
import { Logger } from "@workspace/logger";
import { isStepCount, streamText } from "ai";
import type { NextRequest } from "next/server";

import { clientIp, createRateLimiter } from "@/lib/rate-limit";

import { getKnowledgeBase } from "./knowledge-base";
import type { AskConfig } from "./knowledge-base";
import { systemPrompt } from "./system-prompt";

const logger = new Logger("AskRoute");

const MAX_QUESTION_LENGTH = 500;

const MAX_STEPS = 10;

// Under the platform's function limit, so a hang ends in this route's own
// JSON 502 and not the platform's 504.
const ANSWER_TIMEOUT_MS = 90_000;

const ERROR_MESSAGE = "Sorry, something went wrong. Please try again.";

const CUT_OFF_NOTE = "\n\n(The answer was cut off. Please try again.)";

const UNAVAILABLE_MESSAGE =
  "The assistant is temporarily unavailable. Please try again later.";

const isRateLimited = createRateLimiter();

/**
 * Whether the request comes from this site's own pages. A browser sets
 * Sec-Fetch-Site and Origin itself, and a page cannot forge either; a script
 * outside a browser can send any header. The FAQ block posts to a relative
 * URL, so a real ask is same-origin. An older browser sends only Origin,
 * checked against the request's own, which covers every domain of the site.
 */
function isFromThisSite(req: NextRequest): boolean {
  const site = req.headers.get("sec-fetch-site");

  if (site) {
    return site === "same-origin";
  }

  return req.headers.get("origin") === req.nextUrl.origin;
}

// A cross-site form or a no-cors fetch can only send text/plain or a form
// body without a CORS preflight, so requiring JSON keeps those out too.
function isJson(headers: Headers): boolean {
  const type = headers.get("content-type")?.split(";")[0]?.trim();

  return type?.toLowerCase() === "application/json";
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

/**
 * The answer, chunk by chunk.
 *
 * @yields {string} Each non-empty piece of the answer's text. Throws when the answer
 * fails or stops early.
 */
async function* streamAnswer(
  config: AskConfig,
  question: string,
  signal: AbortSignal,
): AsyncGenerator<string, void> {
  const [{ tools }, instructions] = await Promise.all([
    getKnowledgeBase(config),
    systemPrompt(),
  ]);

  // The stream ends quietly on error; keep it to rethrow, so the caller sees
  // the cause.
  const streamErrors: unknown[] = [];

  const result = streamText({
    model: "anthropic/claude-opus-5",
    maxOutputTokens: 8000,
    reasoning: "low",
    instructions,
    tools,
    stopWhen: isStepCount(MAX_STEPS),
    timeout: { totalMs: ANSWER_TIMEOUT_MS },
    prompt: question,
    abortSignal: signal,
    onError: ({ error }) => {
      streamErrors.push(error);
    },
  });

  // Whitespace is held back until real text follows, so a blank first chunk
  // never commits the 200 before a failure.
  let pending = "";

  for await (const text of result.textStream) {
    pending += text;

    if (pending.trim()) {
      yield pending;
      pending = "";
    }
  }

  try {
    const finishReason = await result.finishReason;

    if (streamErrors.length > 0) {
      throw streamErrors.at(-1);
    }

    if (finishReason === "content-filter") {
      yield "Sorry, I can't answer that.";
    } else if (finishReason !== "stop") {
      throw new Error(`The answer stopped early: ${finishReason}`);
    }
  } catch (error) {
    throw streamErrors.at(-1) ?? error;
  }
}

/**
 * Waits for the answer's first chunk, so a failure before any text gets an
 * error status instead of a 200 that monitoring reads as an answer.
 */
async function answer(
  config: AskConfig,
  question: string,
  signal: AbortSignal,
): Promise<Response> {
  const chunks = streamAnswer(config, question, signal);

  try {
    const first = await chunks.next();
    const body = answerStream(first.done ? "" : first.value, chunks, signal);

    return new Response(body, {
      headers: {
        "Cache-Control": "no-store",
        "Content-Type": "text/plain; charset=utf-8",
      },
    });
  } catch (error) {
    if (!signal.aborted) {
      logger.error("Ask request failed", errorSummary(error));
    }

    return failedAnswer(error);
  }
}

// The SDK's errors carry the request, the visitor's question included, so
// the log keeps only these fields.
function errorSummary(error: unknown) {
  const { name, message } =
    error instanceof Error ? error : new Error(String(error));

  const statusCode =
    error instanceof Object && "statusCode" in error
      ? error.statusCode
      : undefined;

  return { name, statusCode, message };
}

/** The JSON error for an answer that failed before any text was sent. */
function failedAnswer(error: unknown): Response {
  return isBudgetExhausted(error)
    ? askError(UNAVAILABLE_MESSAGE, 503)
    : askError(ERROR_MESSAGE, 502);
}

/**
 * The rest of the answer as a text stream, after its first chunk. The status
 * is sent by then, so a later failure ends it with a cut-off note.
 */
function answerStream(
  first: string,
  rest: AsyncGenerator<string, void>,
  signal: AbortSignal,
): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();

  // The reader can cancel before the request's signal aborts, and a closed
  // stream throws on the next write.
  const reader = { gone: false };
  const isGone = () => reader.gone || signal.aborted;

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (text: string) => {
        if (text && !isGone()) {
          controller.enqueue(encoder.encode(text));
        }
      };

      send(first);

      try {
        for await (const text of rest) {
          send(text);
        }
      } catch (error) {
        if (!isGone()) {
          logger.error(
            "Ask request failed after the answer started",
            errorSummary(error),
          );
          send(CUT_OFF_NOTE);
        }
      } finally {
        if (!isGone()) {
          controller.close();
        }
      }
    },
    // A reader that goes away stops the answer, so nothing is sent to it.
    async cancel() {
      reader.gone = true;
      await rest.return(undefined);
    },
  });
}

/** Every error is `{ error }` JSON, which the FAQ block shows as written. */
function askError(error: string, status: number): Response {
  return Response.json({ error }, { status });
}

export async function POST(req: NextRequest): Promise<Response> {
  const endpoint = env.SANITY_CONTEXT_ENDPOINT;
  const token = env.SANITY_CONTEXT_TOKEN;

  if (!(endpoint && token)) {
    return askError("Asking isn't set up on this site yet.", 503);
  }

  // The status says which check refused it; a visitor only needs to know it
  // failed.
  if (!isFromThisSite(req)) {
    return askError(ERROR_MESSAGE, 403);
  }

  if (!isJson(req.headers)) {
    return askError(ERROR_MESSAGE, 415);
  }

  if (isRateLimited(clientIp(req.headers))) {
    return askError(
      "Too many questions in a short time. Please wait a minute and try again.",
      429,
    );
  }

  const question = await readQuestion(req);

  if (!question || question.length > MAX_QUESTION_LENGTH) {
    return askError(
      `Ask a question of up to ${MAX_QUESTION_LENGTH} characters.`,
      400,
    );
  }

  return answer({ endpoint, token }, question, req.signal);
}
