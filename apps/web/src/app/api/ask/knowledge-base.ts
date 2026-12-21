import { once } from "node:events";

import { createMCPClient } from "@ai-sdk/mcp";
import type { MCPClient } from "@ai-sdk/mcp";
import { Logger } from "@workspace/logger";
import type { ToolSet } from "ai";

const logger = new Logger("AskKnowledgeBase");

// The only tools the model gets: the Knowledge Base ones the prompt names.
// The dataset tools (groq_query and the rest) could read any document the
// token can, secrets.mux included, if the endpoint ever gained a dataset
// source.
const ALLOWED_TOOLS = new Set([
  "initial_context",
  "knowledge_base_search",
  "knowledge_base_read",
]);

// The tool list is listed again this often, so a change on the endpoint is
// picked up without a redeploy.
const TOOL_LIST_TTL_MS = 600_000;

// The connect and the tool listing take no signal, so this bounds them. With
// the answer's own 90 s cap, a question ends well inside the function limit.
const OPEN_TIMEOUT_MS = 15_000;

export interface AskConfig {
  endpoint: string;
  token: string;
}

interface KnowledgeBase {
  client: MCPClient;
  tools: ToolSet;
}

function allowedTools(tools: ToolSet): ToolSet {
  // A renamed or dropped tool would leave the model answering ungrounded.
  const missing = [...ALLOWED_TOOLS].filter((name) => !(name in tools));

  if (missing.length > 0) {
    logger.warn("The endpoint is missing allowed tools", missing);
  }

  return Object.fromEntries(
    Object.entries(tools).filter(([name]) => ALLOWED_TOOLS.has(name)),
  );
}

// One MCP client per server instance, opened on the first question and shared
// by the ones after it, so a question no longer pays for a connect and a tool
// listing. The client drops itself when it fails (open, transport or session
// error), and the next question opens a fresh one. Model errors leave it be.
let knowledgeBase: Promise<KnowledgeBase> | undefined = undefined;

// When the open client's tool list goes stale and the next question drops it.
let knowledgeBaseExpiresAt = 0;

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

async function connectKnowledgeBase(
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
    return { client, tools: allowedTools(await client.tools()) };
  } catch (error) {
    try {
      await client.close();
    } catch (closeError) {
      logger.warn("Knowledge base client did not close", closeError);
    }

    throw error;
  }
}

// Rejects once the open has had OPEN_TIMEOUT_MS; `cancel` ends the wait.
async function openDeadline(cancel: AbortSignal): Promise<never> {
  const timeUp = new AbortController();

  const timer = setTimeout(() => {
    timeUp.abort();
  }, OPEN_TIMEOUT_MS);

  try {
    await once(timeUp.signal, "abort", { signal: cancel });
  } finally {
    clearTimeout(timer);
  }

  throw new Error("The knowledge base did not open in time");
}

// A hung open fails at its deadline, so it is dropped like any failed open
// rather than cached for every question until the TTL. A client that opens
// late is closed.
async function openKnowledgeBase(
  config: AskConfig,
  onFailure: () => void,
): Promise<KnowledgeBase> {
  const connecting = connectKnowledgeBase(config, onFailure);
  const done = new AbortController();

  try {
    return await Promise.race([connecting, openDeadline(done.signal)]);
  } catch (error) {
    void closeKnowledgeBase(connecting);

    throw error;
  } finally {
    done.abort();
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

export async function getKnowledgeBase(
  config: AskConfig,
): Promise<KnowledgeBase> {
  if (knowledgeBase && Date.now() >= knowledgeBaseExpiresAt) {
    dropKnowledgeBase(knowledgeBase);
  }

  if (!knowledgeBase) {
    const opening: Promise<KnowledgeBase> = openKnowledgeBase(config, () => {
      dropKnowledgeBase(opening);
    });

    knowledgeBase = opening;
    knowledgeBaseExpiresAt = Date.now() + TOOL_LIST_TTL_MS;
    void dropOnFailedOpen(opening);
  }

  return knowledgeBase;
}
