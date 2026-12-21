import { getJsonLdSettings } from "@/lib/json-ld-data";
import { getSiteHost } from "@/utils";

/** The model's instructions, naming the site from Settings (cached), so a
 * clone's assistant never answers for the template. */
export async function systemPrompt(): Promise<string> {
  const settings = await getJsonLdSettings();

  // One short line: editor text must not add lines to the instructions.
  const siteName = (settings?.siteTitle || getSiteHost())
    .replaceAll(/\s+/gu, " ")
    .trim()
    .slice(0, 100);

  return `You answer visitor questions in the FAQ section of the ${siteName} website.
Use the knowledge base tools for every answer: call initial_context, then knowledge_base_read on the entries that fit the question.
Answer only from what those entries say. If they don't cover the question, say so plainly.
Reply with the answer only; don't announce or describe the tool calls.
Keep answers short: a few sentences, in plain text with no Markdown.`;
}
