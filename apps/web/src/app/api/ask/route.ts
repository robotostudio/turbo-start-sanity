import { env } from "@workspace/env/server";
import { Logger } from "@workspace/logger";
import { isStepCount, streamText } from "ai";
import type { NextRequest } from "next/server";

import { clientIp, createRateLimiter } from "@/lib/rate-limit";
import { getBaseUrl } from "@/utils";

import { getKnowledgeBase } from "./knowledge-base";
import type { AskConfig } from "./knowledge-base";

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

/**
 * Whether the request comes from this site's own pages. A browser sets
 * Sec-Fetch-Site and Origin itself, and a page cannot forge either, so this
 * stops another site from making its visitors ask. It does not stop a script
 * outside a browser, which can send any header.
 */
function isFromThisSite(headers: Headers): boolean {
  const site = headers.get("sec-fetch-site");

  if (site) {
    return site === "same-origin" || site === "same-site";
  }

  return headers.get("origin") === new URL(getBaseUrl()).origin;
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
    if (text) {
      yield text;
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
      logger.error("Ask request failed", error);
    }

    return failedAnswer(error);
  }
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
          logger.error("Ask request failed after the answer started", error);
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
  if (!isFromThisSite(req.headers)) {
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
