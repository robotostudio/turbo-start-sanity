const ASK_ENDPOINT = "/api/ask";

const ASK_FALLBACK_ERROR = "Sorry, something went wrong. Please try again.";

async function readErrorMessage(response: Response) {
  const contentType = response.headers.get("content-type");

  if (contentType?.includes("application/json") === true) {
    const body: unknown = await response.json();

    return body instanceof Object &&
      "error" in body &&
      // oxlint-disable-next-line roboto/no-runtime-typeof -- the I/O boundary: /api/ask's error body is unparsed JSON, and this package has no schema library to parse it with.
      typeof body.error === "string"
      ? body.error
      : ASK_FALLBACK_ERROR;
  }

  return (await response.text()) || ASK_FALLBACK_ERROR;
}

async function readTextStream(
  response: Response,
  onChunk: (chunk: string) => void,
) {
  if (!response.body) {
    onChunk(await response.text());

    return;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();

  for (;;) {
    // oxlint-disable-next-line eslint/no-await-in-loop -- a stream reader hands out chunks in order: each read waits for the one before.
    const { done, value } = await reader.read();

    if (done) {
      return;
    }

    onChunk(decoder.decode(value, { stream: true }));
  }
}

/**
 * Posts the question and streams the answer into `onChunk`. A failure reaches
 * `onError`, unless the request was aborted on purpose.
 */
export async function askQuestion(
  text: string,
  controller: AbortController,
  onChunk: (chunk: string) => void,
  onError: (message: string) => void,
): Promise<void> {
  try {
    const response = await fetch(ASK_ENDPOINT, {
      body: JSON.stringify({ question: text }),
      headers: { "Content-Type": "application/json" },
      method: "POST",
      signal: controller.signal,
    });

    if (!response.ok) {
      onError(await readErrorMessage(response));

      return;
    }

    await readTextStream(response, (chunk) => {
      if (!controller.signal.aborted) {
        onChunk(chunk);
      }
    });
  } catch {
    if (!controller.signal.aborted) {
      onError(ASK_FALLBACK_ERROR);
    }
  }
}
